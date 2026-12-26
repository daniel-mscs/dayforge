-- Finanças: "de quem é" cada compra do cartão, quanto a pessoa já pagou e a
-- regra 50/30/20 guardada na conta.
-- Rode UMA vez no Supabase: Dashboard → SQL Editor → cole tudo → Run.
-- Pode rodar de novo sem problema.
-- Enquanto isso não for rodado o app funciona igual: a pessoa vai numa
-- etiqueta no fim do nome da compra ("Geladeira ⟦Mãe|||⟧") e a regra fica só
-- no aparelho. Este arquivo converte as etiquetas em colunas.
begin;

alter table public.financeiro_cartao
  add column if not exists pessoa text,
  add column if not exists valor_pessoa numeric,
  add column if not exists valor_recebido numeric not null default 0,
  add column if not exists recebido_em date,
  add column if not exists data_compra date;

alter table public.financeiro_recorrentes
  add column if not exists pessoa text;

alter table public.financeiro_config
  add column if not exists regra jsonb;

-- Carteira aceita outros tipos além de FII e Tesouro: tira a trava antiga da
-- coluna "tipo", se existir.
do $$
declare r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = 'public.financeiro_ativos'::regclass
      and c.contype = 'c' and array_length(c.conkey, 1) = 1 and a.attname = 'tipo'
  loop
    execute format('alter table public.financeiro_ativos drop constraint %I', r.conname);
  end loop;
end $$;

update public.financeiro_cartao c set
  pessoa         = m.p[1],
  valor_pessoa   = nullif(m.p[2], '')::numeric,
  valor_recebido = coalesce(nullif(m.p[3], '')::numeric, 0),
  recebido_em    = nullif(m.p[4], '')::date,
  item           = regexp_replace(c.item, '\s*⟦[^⟧]*⟧\s*$', '')
from (
  select id, regexp_match(item, '⟦([^|⟧]*)\|([^|⟧]*)\|([^|⟧]*)\|([^|⟧]*)⟧\s*$') as p
  from public.financeiro_cartao
  where item like '%⟧%'
) m
where m.id = c.id and m.p is not null;

update public.financeiro_recorrentes r set
  pessoa = m.p[1],
  nome   = regexp_replace(r.nome, '\s*⟦[^⟧]*⟧\s*$', '')
from (
  select id, regexp_match(nome, '⟦([^|⟧]*)\|([^|⟧]*)\|([^|⟧]*)\|([^|⟧]*)⟧\s*$') as p
  from public.financeiro_recorrentes
  where nome like '%⟧%'
) m
where m.id = r.id and m.p is not null;

commit;

-- Faz a API enxergar as colunas novas na hora
notify pgrst, 'reload schema';
