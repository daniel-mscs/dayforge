-- ═══════════════════════════════════════════════════════════════════
-- DayForge: exclusão de conta pelo próprio usuário (exigência da Google Play)
-- Rode UMA vez no Supabase: Dashboard → SQL Editor → cole tudo → Run.
-- Pode rodar de novo sem problema (só recria a função).
--
-- Cria a função public.excluir_minha_conta(). O app chama ela com o usuário
-- logado (supabase.rpc("excluir_minha_conta")). Ela apaga TODOS os dados do
-- próprio usuário (auth.uid()) em todas as tabelas do schema public e depois
-- a conta em auth.users. Ninguém consegue apagar a conta de outra pessoa:
-- a função não recebe parâmetro, usa só o usuário do token.
-- ═══════════════════════════════════════════════════════════════════

create or replace function public.excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  r record;
  passe int;
  pendentes int;
  colunas_dono text[] := array[
    'user_id', 'aluno_id', 'solicitante_id', 'destinatario_id'
  ];
begin
  if uid is null then
    raise exception 'Precisa estar logado para excluir a conta';
  end if;

  -- Várias passadas: se uma tabela "filha" ainda segura a linha de outra
  -- (chave estrangeira sem cascade), a próxima passada resolve.
  for passe in 1..6 loop
    pendentes := 0;

    -- 1) Linhas filhas ligadas a linhas do usuário em outra tabela
    --    (ex.: rotina_tarefas.dia_id → rotina_dias, que tem user_id)
    for r in
      select
        c.conrelid::regclass as filha,
        a.attname as col_filha,
        c.confrelid::regclass as pai,
        ap.attname as col_pai
      from pg_constraint c
      join pg_attribute a
        on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      join pg_attribute ap
        on ap.attrelid = c.confrelid and ap.attnum = c.confkey[1]
      where c.contype = 'f'
        and array_length(c.conkey, 1) = 1
        and c.connamespace = 'public'::regnamespace
        and exists (
          select 1 from information_schema.columns ic
          where ic.table_schema = 'public'
            and ic.table_name = (c.confrelid::regclass)::text
            and ic.column_name = 'user_id'
        )
    loop
      begin
        execute format(
          'delete from %s where %I in (select %I from %s where user_id = $1)',
          r.filha, r.col_filha, r.col_pai, r.pai
        ) using uid;
      exception when others then
        pendentes := pendentes + 1;
      end;
    end loop;

    -- 2) Linhas do próprio usuário em todas as tabelas
    for r in
      select ic.table_name, ic.column_name
      from information_schema.columns ic
      join information_schema.tables it
        on it.table_schema = ic.table_schema
       and it.table_name = ic.table_name
       and it.table_type = 'BASE TABLE'
      where ic.table_schema = 'public'
        and ic.column_name = any (colunas_dono)
        and ic.data_type = 'uuid'
    loop
      begin
        execute format('delete from public.%I where %I = $1',
                       r.table_name, r.column_name) using uid;
      exception when others then
        pendentes := pendentes + 1;
      end;
    end loop;

    exit when pendentes = 0;
  end loop;

  -- 3) A conta de login
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
