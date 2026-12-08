-- ═══════════════════════════════════════════════════════════════════
-- DayForge: otimização do banco e privacidade do perfil
-- Rode UMA vez no Supabase: Dashboard → SQL Editor → cole tudo → Run.
-- Pode rodar de novo sem problema (é idempotente). Não apaga dados.
--
-- 1) Índices: várias tabelas só tinham índice no "id". Toda consulta
--    "registros do usuário X no dia/mês Y" varria a tabela inteira, e isso
--    fica mais lento conforme os dados (e os usuários) crescem.
-- 2) peso_registro tinha a mesma restrição UNIQUE (user_id, data) duplicada.
-- 3) Privacidade: a regra "perfil select ranking" deixava qualquer usuário
--    logado ler o perfil completo de todo mundo (peso, altura, nascimento,
--    "sobre mim"...). O app só precisa do NOME de outras pessoas (ranking do
--    RPG e busca de aliados): agora isso vem de duas funções que devolvem só
--    user_id + nome, e a regra ampla é removida.
-- ═══════════════════════════════════════════════════════════════════

-- 1) Índices ───────────────────────────────────────────────────────────
do $$
declare
  i text[];
  indices text[][] := array[
    array['agua_registro',            'user_id, data'],
    array['alimentos_custom',         'user_id'],
    array['cardio_registro',          'user_id, data'],
    array['exercicio',                'user_id, treino, ordem'],
    array['faculdade_tarefas',        'user_id, prazo'],
    array['financeiro_ativos',        'user_id'],
    array['financeiro_cartao',        'user_id, ano, mes'],
    array['financeiro_cartoes',       'user_id'],
    array['financeiro_compras',       'ativo_id'],
    array['financeiro_contas',        'user_id, ano, mes'],
    array['financeiro_dividas',       'user_id'],
    array['financeiro_entradas',      'user_id, ano, mes'],
    array['financeiro_gastos',        'user_id, ano, mes'],
    array['financeiro_investimentos', 'user_id, ano, mes'],
    array['financeiro_metas',         'user_id'],
    array['financeiro_proventos',     'ativo_id'],
    array['financeiro_recorrentes',   'user_id'],
    array['foco_sessoes',             'user_id, data'],
    array['habitos_custom',           'user_id'],
    array['historico_carga',          'user_id, exercicio_nome, created_at'],
    array['macros_registro',          'user_id, data'],
    array['medidas_registro',         'user_id, data'],
    array['metas_pessoais',           'user_id'],
    array['mobilidade_exercicios',    'user_id, ordem'],
    array['mobilidade_log',           'user_id, data'],
    array['notas_dia',                'user_id, data'],
    array['plano_aportes',            'plano_id'],
    array['plano_itens',              'user_id'],
    array['planos',                   'user_id'],
    array['rotina_tarefas',           'dia_id, ordem'],
    array['rpg_amizades',             'destinatario_id'],
    array['rpg_conquistas',           'user_id, created_at'],
    array['rpg_perfil',               'xp desc'],
    array['rpg_xp_log',               'user_id, created_at'],
    array['suplementos',              'user_id, ordem'],
    array['treinos_finalizados',      'user_id, created_at'],
    array['vinculos_profissional',    'aluno_id']
  ];
  nome text;
begin
  foreach i slice 1 in array indices loop
    if to_regclass('public.' || i[1]) is null then
      raise notice 'tabela % não existe, pulando', i[1];
      continue;
    end if;
    nome := 'idx_' || i[1] || '_' || regexp_replace(replace(i[2], ' desc', '_desc'), '[^a-z_]+', '_', 'g');
    execute format('create index if not exists %I on public.%I (%s)', nome, i[1], i[2]);
  end loop;
end $$;

-- 2) peso_registro: remove a restrição UNIQUE duplicada (mantém uma) ────
do $$
declare
  r record;
  manter text;
begin
  for r in
    select pg_get_constraintdef(c.oid) as def, array_agg(c.conname order by c.conname) as nomes
    from pg_constraint c
    where c.conrelid = 'public.peso_registro'::regclass and c.contype = 'u'
    group by 1
    having count(*) > 1
  loop
    manter := r.nomes[1];
    for i in 2 .. array_length(r.nomes, 1) loop
      execute format('alter table public.peso_registro drop constraint %I', r.nomes[i]);
      raise notice 'removida restrição duplicada % (mantida %)', r.nomes[i], manter;
    end loop;
  end loop;
end $$;

-- 3) Privacidade do perfil ───────────────────────────────────────────
-- Nomes de uma lista de usuários (ranking do RPG): só user_id e nome
create or replace function public.nomes_usuarios(ids uuid[])
returns table (user_id uuid, nome text)
language sql
stable
security definer
set search_path = public
as $$
  select p.user_id, p.nome
  from public.perfil p
  where p.user_id = any (ids)
    and auth.uid() is not null;
$$;

-- Busca de usuários pelo nome (adicionar aliados): só user_id e nome
create or replace function public.buscar_usuarios(termo text)
returns table (user_id uuid, nome text)
language sql
stable
security definer
set search_path = public
as $$
  select p.user_id, p.nome
  from public.perfil p
  where auth.uid() is not null
    and length(trim(termo)) >= 2
    and p.nome ilike '%' || trim(termo) || '%'
    and p.user_id <> auth.uid()
  order by p.nome
  limit 15;
$$;

grant execute on function public.nomes_usuarios(uuid[]) to authenticated;
grant execute on function public.buscar_usuarios(text) to authenticated;

-- Remove a regra que expunha o perfil completo de todos os usuários.
-- (O próprio usuário continua lendo o seu pela regra owner_perfil, e o
--  profissional continua vendo os alunos pela regra "profissional: ver aluno".)
drop policy if exists "perfil select ranking" on public.perfil;
