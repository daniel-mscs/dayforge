-- Técnica avançada do exercício (drop-set, rest-pause, pirâmide, cluster,
-- FST-7, isometria, negativa, parciais). Vazio = normal.
-- Enquanto isso não for rodado, o app guarda a técnica na observação.
alter table public.exercicio
  add column if not exists tecnica text;
