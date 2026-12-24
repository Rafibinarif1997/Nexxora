-- Enable RLS; add narrowly scoped policies after wallet-to-user authentication is implemented.
alter table public.profiles enable row level security;
alter table public.missions enable row level security;
alter table public.mission_completions enable row level security;
alter table public.artifacts enable row level security;
alter table public.profile_artifacts enable row level security;
alter table public.xp_ledger enable row level security;
-- Do not allow clients to insert arbitrary XP or approve their own missions.
