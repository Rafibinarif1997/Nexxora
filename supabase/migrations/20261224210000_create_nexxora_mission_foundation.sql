create extension if not exists pgcrypto;

create table if not exists public.nexxora_missions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  category text not null check (category in ('community','exploration','genesis','seasonal')),
  verification_type text not null check (verification_type in ('manual','social_api','onchain','automatic')),
  required_count integer not null default 1 check (required_count > 0),
  is_active boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nexxora_mission_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mission_id uuid not null references public.nexxora_missions(id) on delete restrict,
  wallet_address text not null check (wallet_address ~* '^0x[a-f0-9]{40}$'),
  token_id integer check (token_id between 1 and 333),
  evidence_url text,
  evidence jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  reviewer_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, mission_id, token_id)
);

create index if not exists nexxora_submissions_user_status_idx on public.nexxora_mission_submissions(user_id, status);
create index if not exists nexxora_submissions_wallet_idx on public.nexxora_mission_submissions(lower(wallet_address));
create index if not exists nexxora_submissions_mission_status_idx on public.nexxora_mission_submissions(mission_id, status);

create table if not exists public.nexxora_evolution_events (
  id uuid primary key default gen_random_uuid(),
  token_id integer not null check (token_id between 1 and 333),
  wallet_address text not null check (wallet_address ~* '^0x[a-f0-9]{40}$'),
  previous_level smallint not null check (previous_level between 1 and 4),
  new_level smallint not null check (new_level between 2 and 5 and new_level = previous_level + 1),
  verified_mission_count integer not null check (verified_mission_count >= 0),
  transaction_hash text unique,
  created_at timestamptz not null default now()
);

alter table public.nexxora_missions enable row level security;
alter table public.nexxora_mission_submissions enable row level security;
alter table public.nexxora_evolution_events enable row level security;

drop policy if exists "Anyone can read active NEXXORA missions" on public.nexxora_missions;
create policy "Anyone can read active NEXXORA missions" on public.nexxora_missions for select using (is_active = true);

drop policy if exists "Users can read their own NEXXORA submissions" on public.nexxora_mission_submissions;
create policy "Users can read their own NEXXORA submissions" on public.nexxora_mission_submissions for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can submit pending NEXXORA missions" on public.nexxora_mission_submissions;
create policy "Users can submit pending NEXXORA missions" on public.nexxora_mission_submissions for insert to authenticated with check (auth.uid() = user_id and status = 'pending' and reviewed_at is null and reviewer_note is null);

comment on table public.nexxora_missions is 'NEXXORA mission catalogue. New missions remain inactive until configured and verified.';
comment on table public.nexxora_mission_submissions is 'User mission claims. Client submissions are always pending and cannot self-verify.';
comment on table public.nexxora_evolution_events is 'Audit trail for trusted on-chain NFT evolution transactions.';
