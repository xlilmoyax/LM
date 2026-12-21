-- ============================================================================
-- LM — Nueva base de datos en Supabase (PostgreSQL)
-- Plataforma de teoría musical, acordes y armonía
-- ============================================================================
-- Esta es la ÚNICA fuente de verdad del esquema. Cualquier cambio debe
-- documentarse y justificarse (Principio obligatorio #2).
-- ============================================================================

-- Extensiones
create extension if not exists "uuid-ossp";

-- ----------------------------------------------------------------------------
-- Tabla: users (usuarios registrados)
-- Mapea a RegisteredUser en src/types.ts (camelCase <-> snake_case)
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default uuid_generate_v4(),
  fullname text not null,
  email text unique not null,
  level text not null default 'beginner', -- beginner | intermediate | advanced
  membership text not null default 'ninguno', -- gold | plata | bronce | ninguno
  favorite_chords jsonb not null default '[]'::jsonb,
  saved_progressions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índices
create index if not exists idx_users_email on public.users(email);
create index if not exists idx_users_level on public.users(level);
create index if not exists idx_users_membership on public.users(membership);

-- RLS: Row Level Security
alter table public.users enable row level security;

-- Policies: usuarios pueden leer/escribir su propio perfil
create policy "users_select_own" on public.users
  for select using (auth.uid() = id);

create policy "users_insert_own" on public.users
  for insert with check (auth.uid() = id);

create policy "users_update_own" on public.users
  for update using (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- Tabla: progressions (progresiones armónicas guardadas)
-- ----------------------------------------------------------------------------
create table if not exists public.progressions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  key_name text not null, -- tónica (ej. C, G, Am)
  name text not null,
  chords jsonb not null default '[]'::jsonb, -- array de ProgressionChord
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_progressions_user_id on public.progressions(user_id);
create index if not exists idx_progressions_created_at on public.progressions(created_at desc);

alter table public.progressions enable row level security;

create policy "progressions_select_own" on public.progressions
  for select using (auth.uid() = user_id);

create policy "progressions_insert_own" on public.progressions
  for insert with check (auth.uid() = user_id);

create policy "progressions_update_own" on public.progressions
  for update using (auth.uid() = user_id);

create policy "progressions_delete_own" on public.progressions
  for delete using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Tabla: exercise_results (resultado de ejercicios de entrenamiento auditivo)
-- ----------------------------------------------------------------------------
create table if not exists public.exercise_results (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  module text not null, -- intervals | chords | scales | progressions | functions
  exercise_type text not null,
  correct boolean not null,
  attempted_at timestamptz not null default now()
);

create index if not exists idx_exercise_results_user_id on public.exercise_results(user_id);
create index if not exists idx_exercise_results_module on public.exercise_results(module);

alter table public.exercise_results enable row level security;

create policy "exercise_results_select_own" on public.exercise_results
  for select using (auth.uid() = user_id);

create policy "exercise_results_insert_own" on public.exercise_results
  for insert with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Función: updated_at automática para users y progressions
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

create trigger trg_progressions_updated_at
  before update on public.progressions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Comentarios
-- ----------------------------------------------------------------------------
comment on table public.users is 'Perfiles de usuarios de LM';
comment on table public.progressions is 'Progresiones armónicas guardadas por usuarios';
comment on table public.exercise_results is 'Resultados de ejercicios de entrenamiento auditivo';
