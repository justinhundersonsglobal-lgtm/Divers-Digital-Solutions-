-- DIVERS DIGITAL SOLUTIONS
-- Consolidated admin workflow permissions
-- Run in Supabase SQL Editor.
--
-- Admin accounts must have public.profiles.role = 'admin'.
-- Existing client RLS policies are retained; this adds admin access.
-- Missing optional tables are skipped safely.

do $$
declare
  tbl text;
  policy_name text;
  tables text[] := array[
    'bookings',
    'quotations',
    'invoices',
    'projects',
    'payments',
    'messages',
    'revisions',
    'reviews'
  ];
begin
  -- Permit authenticated inserts that rely on identity/serial sequences.
  grant usage, select on all sequences in schema public to authenticated;

  foreach tbl in array tables loop
    if to_regclass(format('public.%I', tbl)) is not null then
      -- Ensure the Supabase authenticated role has SQL privileges.
      execute format(
        'grant select, insert, update, delete on table public.%I to authenticated',
        tbl
      );

      -- Keep row-level security enabled.
      execute format(
        'alter table public.%I enable row level security',
        tbl
      );

      policy_name := 'Divers admins manage ' || tbl;

      -- Add a single admin-only policy for all admin workflow operations.
      execute format('drop policy if exists %I on public.%I', policy_name, tbl);

      execute format(
        'create policy %I on public.%I
         for all to authenticated
         using (
           exists (
             select 1
             from public.profiles p
             where p.id = auth.uid()
               and p.role = ''admin''
           )
         )
         with check (
           exists (
             select 1
             from public.profiles p
             where p.id = auth.uid()
               and p.role = ''admin''
           )
         )',
        policy_name,
        tbl
      );
    end if;
  end loop;
end $$;
