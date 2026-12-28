begin;

create table if not exists public.roadmap_feedback_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.roadmap_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  category text not null check (category in ('bug', 'course', 'suggestion', 'other')),
  message text not null check (char_length(message) between 1 and 2000 and message ~ '[^[:space:]]'),
  screen text not null check (screen in ('plan', 'courses', 'mypage', 'references')),
  created_at timestamptz not null default now()
);

create table if not exists public.roadmap_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  expires_at timestamptz not null
);

create table if not exists public.roadmap_plans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision integer not null check (revision > 0),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and octet_length(plan::text) <= 262144),
  updated_at timestamptz not null default now()
);

create index if not exists roadmap_feedback_date_idx
  on public.roadmap_feedback (created_at desc, id desc);
create index if not exists roadmap_sessions_expiry_idx on public.roadmap_sessions (expires_at);
create index if not exists roadmap_sessions_user_idx on public.roadmap_sessions (user_id);

alter table public.roadmap_feedback_admins enable row level security;
alter table public.roadmap_feedback enable row level security;
alter table public.roadmap_sessions enable row level security;
alter table public.roadmap_plans enable row level security;

-- Existing rows are preserved. Access moves to the same-origin server.
drop policy if exists "operator checks own membership" on public.roadmap_feedback_admins;
drop policy if exists "signed-in users submit feedback" on public.roadmap_feedback;
drop policy if exists "operators can read feedback" on public.roadmap_feedback;

revoke all on public.roadmap_feedback_admins, public.roadmap_feedback, public.roadmap_sessions,
  public.roadmap_plans from public, anon, authenticated;
-- Table-level revocation does not remove existing column-level grants.
revoke insert (category, message, screen), select (id, category, message, screen, created_at)
  on public.roadmap_feedback from anon, authenticated;

grant select on public.roadmap_feedback_admins to service_role;
grant select, insert on public.roadmap_feedback to service_role;
grant select, insert, delete on public.roadmap_sessions to service_role;
grant select, insert, update on public.roadmap_plans to service_role;

commit;
