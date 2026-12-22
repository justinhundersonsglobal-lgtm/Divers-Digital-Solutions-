-- Divers Digital Solutions: secure client/admin messaging centre
-- Run once in Supabase SQL Editor before using the messaging centre.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(trim(message)) between 1 and 3000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_client_created_idx on public.messages(client_id, created_at);
alter table public.messages enable row level security;
drop policy if exists "Clients and admins can read conversation messages" on public.messages;
create policy "Clients and admins can read conversation messages"
on public.messages for select to authenticated
using (
  client_id = auth.uid()
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
drop policy if exists "Clients and admins can send conversation messages" on public.messages;
create policy "Clients and admins can send conversation messages"
on public.messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and (
    client_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  )
);
drop policy if exists "Clients and admins can mark conversation messages read" on public.messages;
create policy "Clients and admins can mark conversation messages read"
on public.messages for update to authenticated
using (
  (client_id = auth.uid() and sender_id <> auth.uid())
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
)
with check (
  (client_id = auth.uid() and sender_id <> auth.uid())
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);
