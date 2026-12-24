create table if not exists public.nexxora_wallet_challenges (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null check (wallet_address ~* '^0x[a-f0-9]{40}$'),
  action text not null check (action in ('submit','review')),
  payload jsonb not null default '{}'::jsonb,
  message text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nexxora_wallet_challenges_expiry_idx on public.nexxora_wallet_challenges(expires_at);
alter table public.nexxora_wallet_challenges enable row level security;
alter table public.nexxora_mission_submissions alter column user_id drop not null;
create unique index if not exists nexxora_submission_wallet_mission_token_uidx
  on public.nexxora_mission_submissions(lower(wallet_address), mission_id, coalesce(token_id, 0));
