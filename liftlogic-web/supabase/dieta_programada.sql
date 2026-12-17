-- Dieta programada (aba Macros → Dieta programada): o cardápio de vários dias
-- de cada pessoa, guardado como JSON. Uma linha por usuário.
-- Enquanto isso não for rodado, o app guarda o plano só no aparelho.
create table if not exists public.dieta_programada (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plano jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.dieta_programada enable row level security;

drop policy if exists "dieta_programada: dono lê" on public.dieta_programada;
create policy "dieta_programada: dono lê" on public.dieta_programada
  for select using (auth.uid() = user_id);

drop policy if exists "dieta_programada: dono grava" on public.dieta_programada;
create policy "dieta_programada: dono grava" on public.dieta_programada
  for insert with check (auth.uid() = user_id);

drop policy if exists "dieta_programada: dono altera" on public.dieta_programada;
create policy "dieta_programada: dono altera" on public.dieta_programada
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "dieta_programada: dono apaga" on public.dieta_programada;
create policy "dieta_programada: dono apaga" on public.dieta_programada
  for delete using (auth.uid() = user_id);
