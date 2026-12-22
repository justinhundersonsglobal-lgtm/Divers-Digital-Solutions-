-- Divers Digital Solutions: allow verified admins to update booking workflow status.
-- Run this in the Supabase SQL Editor.
-- Admin identity is checked against public.profiles (id, role).

alter table public.bookings enable row level security;

drop policy if exists "Admins can update booking workflow" on public.bookings;

create policy "Admins can update booking workflow"
on public.bookings
for update
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
)
with check (
  exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  )
);
