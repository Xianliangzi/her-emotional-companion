create table if not exists public.memories (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  emotion_key text,
  text text,
  generated_image text,
  image_generation_status text,
  memory jsonb not null default '{}'::jsonb
);

alter table public.memories enable row level security;

drop policy if exists "Users can read their own memories" on public.memories;
create policy "Users can read their own memories"
on public.memories
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own memories" on public.memories;
create policy "Users can insert their own memories"
on public.memories
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own memories" on public.memories;
create policy "Users can update their own memories"
on public.memories
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own memories" on public.memories;
create policy "Users can delete their own memories"
on public.memories
for delete
to authenticated
using (auth.uid() = user_id);

create index if not exists memories_user_created_at_idx
on public.memories (user_id, created_at desc);
