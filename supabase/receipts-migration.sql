-- Divers Digital Solutions: payment receipts migration
-- Run once in Supabase SQL Editor before using the admin payment form.
alter table public.payments
  add column if not exists receipt_number text,
  add column if not exists payment_method text,
  add column if not exists transaction_reference text,
  add column if not exists paid_at date,
  add column if not exists status text not null default 'confirmed';

create unique index if not exists payments_receipt_number_unique
  on public.payments(receipt_number) where receipt_number is not null;
create index if not exists payments_invoice_id_idx on public.payments(invoice_id);

alter table public.payments enable row level security;

drop policy if exists "Admins can insert confirmed payments" on public.payments;
create policy "Admins can insert confirmed payments"
on public.payments for insert to authenticated
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));

drop policy if exists "Admins can read payment receipts" on public.payments;
create policy "Admins can read payment receipts"
on public.payments for select to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));

drop policy if exists "Clients can read their own payment receipts" on public.payments;
create policy "Clients can read their own payment receipts"
on public.payments for select to authenticated
using (
  exists (
    select 1 from public.invoices i
    join public.bookings b on b.id=i.booking_id
    where i.id=payments.invoice_id and b.client_id=auth.uid()
  )
);

drop policy if exists "Admins can update invoice payment status" on public.invoices;
create policy "Admins can update invoice payment status"
on public.invoices for update to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'))
with check (exists (select 1 from public.profiles p where p.id=auth.uid() and p.role='admin'));
