-- ============================================================================
-- Rehman Agro Traders — Initial Database Schema, RLS Policies & Transactions
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper function for updated_at triggers
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. business_settings (singleton row, id = 1)
-- ----------------------------------------------------------------------------
create table if not exists public.business_settings (
  id integer primary key default 1 check (id = 1),
  business_name text not null default 'REHMAN AGRO TRADERS',
  owner_name text not null default 'Muhammad Yasir Arfat',
  phone text not null default '0300-2324203',
  email text default 'yasir@rehmanagro.pk',
  address text not null default 'Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Pakistan',
  ntn text default '7310235',
  strn text default '',
  header_image_url text,
  logo_url text,
  default_gst_percent numeric(5,2) not null default 18.00 check (default_gst_percent >= 0 and default_gst_percent <= 100),
  always_allow_discounts boolean not null default true,
  default_discount_type text not null default 'percent' check (default_discount_type in ('percent', 'fixed')),
  default_note text default E'1. Validity: 7 days from quotation date.\n2. Prices include standard loading at Kalar Wali warehouse unless freight is specified.',
  quotation_prefix text not null default 'QT-2026-',
  invoice_prefix text not null default 'INV-2026-',
  next_quotation_number integer not null default 1 check (next_quotation_number >= 1),
  next_invoice_number integer not null default 1 check (next_invoice_number >= 1),
  updated_at timestamptz not null default now()
);

create trigger trg_business_settings_updated_at
before update on public.business_settings
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. signatures
-- ----------------------------------------------------------------------------
create table if not exists public.signatures (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  image_url text not null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. customers
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  manager_name text,
  phone text default '',
  address text default '',
  ntn text default '',
  strn text default '',
  email text,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_company_name on public.customers (company_name);

create trigger trg_customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. products
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand text default '',
  category text not null check (category in ('fertilizer', 'pesticide', 'seed')),
  packing text default '',
  uom text not null default 'Bag',
  price numeric(12,2) not null default 0 check (price >= 0),
  image_url text,
  in_stock boolean not null default true,
  show_on_website boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_website on public.products (show_on_website, sort_order);

create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. documents (quotations and invoices share one table)
-- ----------------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('quotation', 'invoice')),
  ref_number text not null unique,
  title text not null,
  status text not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_address text default '',
  customer_ntn text default '',
  customer_strn text default '',
  customer_phone text default '',
  date date not null default current_date,
  other_tax_percent numeric(5,2) not null default 0 check (other_tax_percent >= 0),
  other_charges numeric(12,2) not null default 0,
  overall_discount_type text not null default 'percent' check (overall_discount_type in ('percent', 'fixed')),
  overall_discount_value numeric(12,2) not null default 0 check (overall_discount_value >= 0),
  note text default '',
  signature_id uuid references public.signatures(id) on delete set null,
  converted_from_id uuid references public.documents(id) on delete set null,
  converted_to_id uuid references public.documents(id) on delete set null,
  sub_total numeric(14,2) not null default 0,
  discount_total numeric(14,2) not null default 0,
  gst_total numeric(14,2) not null default 0,
  other_tax_amount numeric(14,2) not null default 0,
  grand_total numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_documents_status_by_type check (
    (type = 'quotation' and status in ('draft', 'sent', 'accepted', 'converted')) or
    (type = 'invoice' and status in ('unpaid', 'partial', 'paid'))
  )
);

create index if not exists idx_documents_type_date on public.documents (type, date desc);
create index if not exists idx_documents_customer_id on public.documents (customer_id);
create index if not exists idx_documents_status on public.documents (status);
create index if not exists idx_documents_converted_from on public.documents (converted_from_id);

create trigger trg_documents_updated_at
before update on public.documents
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. document_items
-- ----------------------------------------------------------------------------
create table if not exists public.document_items (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  position integer not null default 0,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  uom text not null default 'Bag',
  qty numeric(12,3) not null default 1 check (qty >= 0),
  price numeric(12,2) not null default 0 check (price >= 0),
  discount_type text not null default 'percent' check (discount_type in ('percent', 'fixed')),
  discount_value numeric(12,2) not null default 0 check (discount_value >= 0),
  gst_percent numeric(5,2) not null default 0 check (gst_percent >= 0)
);

create index if not exists idx_document_items_doc_pos on public.document_items (document_id, position);

-- ----------------------------------------------------------------------------
-- 7. quote_requests (public storefront leads)
-- ----------------------------------------------------------------------------
create table if not exists public.quote_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  phone text not null check (char_length(trim(phone)) > 0),
  company text,
  message text default '',
  requested_products jsonb not null default '[]'::jsonb,
  status text not null default 'new' check (status in ('new', 'reviewed', 'quoted', 'archived')),
  created_at timestamptz not null default now()
);

create index if not exists idx_quote_requests_status_created on public.quote_requests (status, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. payments (optional invoice payments)
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.documents(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  date date not null default current_date,
  note text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_invoice_id on public.payments (invoice_id, date desc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Public can ONLY:
--   1) Read products where show_on_website = true
--   2) Insert into quote_requests
-- Everything else requires an authenticated admin user.
-- ============================================================================

alter table public.business_settings enable row level security;
alter table public.signatures enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.documents enable row level security;
alter table public.document_items enable row level security;
alter table public.quote_requests enable row level security;
alter table public.payments enable row level security;

-- business_settings: authenticated admin only
create policy "Admin full access to business_settings"
  on public.business_settings for all
  to authenticated
  using (true)
  with check (true);

-- signatures: authenticated admin only
create policy "Admin full access to signatures"
  on public.signatures for all
  to authenticated
  using (true)
  with check (true);

-- customers: authenticated admin only
create policy "Admin full access to customers"
  on public.customers for all
  to authenticated
  using (true)
  with check (true);

-- products: public can read visible products; authenticated admin has full access
create policy "Public read website products"
  on public.products for select
  to anon
  using (show_on_website = true);

create policy "Admin full access to products"
  on public.products for all
  to authenticated
  using (true)
  with check (true);

-- documents: authenticated admin only
create policy "Admin full access to documents"
  on public.documents for all
  to authenticated
  using (true)
  with check (true);

-- document_items: authenticated admin only
create policy "Admin full access to document_items"
  on public.document_items for all
  to authenticated
  using (true)
  with check (true);

-- quote_requests: public can insert; authenticated admin has full access
create policy "Public can submit quote requests"
  on public.quote_requests for insert
  to anon
  with check (status = 'new');

create policy "Admin full access to quote_requests"
  on public.quote_requests for all
  to authenticated
  using (true)
  with check (true);

-- payments: authenticated admin only
create policy "Admin full access to payments"
  on public.payments for all
  to authenticated
  using (true)
  with check (true);

-- ============================================================================
-- ATOMIC TRANSACTION FUNCTIONS
-- ============================================================================

-- Reserve and increment the next reference number atomically
create or replace function public.allocate_document_ref(p_type text)
returns text
language plpgsql
security invoker
as $$
declare
  v_prefix text;
  v_num integer;
  v_ref text;
begin
  if p_type not in ('quotation', 'invoice') then
    raise exception 'Invalid document type: %', p_type;
  end if;

  if p_type = 'quotation' then
    select quotation_prefix, next_quotation_number
      into v_prefix, v_num
      from public.business_settings
      where id = 1
      for update;

    update public.business_settings
      set next_quotation_number = next_quotation_number + 1
      where id = 1;
  else
    select invoice_prefix, next_invoice_number
      into v_prefix, v_num
      from public.business_settings
      where id = 1
      for update;

    update public.business_settings
      set next_invoice_number = next_invoice_number + 1
      where id = 1;
  end if;

  v_ref := coalesce(v_prefix, case when p_type = 'quotation' then 'QT-' else 'INV-' end)
           || lpad(coalesce(v_num, 1)::text, 3, '0');
  return v_ref;
end;
$$;

-- Convert a quotation into an invoice in a single database transaction
create or replace function public.convert_quotation_to_invoice(p_quotation_id uuid)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_quote public.documents%rowtype;
  v_invoice_ref text;
  v_invoice_id uuid;
  v_invoice_title text;
begin
  -- Lock the source quotation row
  select * into v_quote
    from public.documents
    where id = p_quotation_id and type = 'quotation'
    for update;

  if not found then
    raise exception 'Quotation not found: %', p_quotation_id;
  end if;

  if v_quote.status = 'converted' and v_quote.converted_to_id is not null then
    return v_quote.converted_to_id;
  end if;

  -- Allocate next invoice number atomically
  v_invoice_ref := public.allocate_document_ref('invoice');

  -- Derive invoice title from quotation title
  if v_quote.title ilike 'Quotation For%' then
    v_invoice_title := regexp_replace(v_quote.title, '^Quotation For', 'Invoice For', 'i');
  elsif v_quote.title ilike 'Quotation%' then
    v_invoice_title := regexp_replace(v_quote.title, '^Quotation', 'Invoice', 'i');
  else
    v_invoice_title := 'Invoice For ' || v_quote.customer_name;
  end if;

  -- Create the new invoice copying snapshot, discounts, taxes, note, signature & totals
  insert into public.documents (
    type,
    ref_number,
    title,
    status,
    customer_id,
    customer_name,
    customer_address,
    customer_ntn,
    customer_strn,
    customer_phone,
    date,
    other_tax_percent,
    other_charges,
    overall_discount_type,
    overall_discount_value,
    note,
    signature_id,
    converted_from_id,
    sub_total,
    discount_total,
    gst_total,
    other_tax_amount,
    grand_total
  ) values (
    'invoice',
    v_invoice_ref,
    v_invoice_title,
    'unpaid',
    v_quote.customer_id,
    v_quote.customer_name,
    v_quote.customer_address,
    v_quote.customer_ntn,
    v_quote.customer_strn,
    v_quote.customer_phone,
    current_date,
    v_quote.other_tax_percent,
    v_quote.other_charges,
    v_quote.overall_discount_type,
    v_quote.overall_discount_value,
    v_quote.note,
    v_quote.signature_id,
    v_quote.id,
    v_quote.sub_total,
    v_quote.discount_total,
    v_quote.gst_total,
    v_quote.other_tax_amount,
    v_quote.grand_total
  )
  returning id into v_invoice_id;

  -- Copy all line items preserving order, discounts, and GST
  insert into public.document_items (
    document_id,
    position,
    product_id,
    name,
    uom,
    qty,
    price,
    discount_type,
    discount_value,
    gst_percent
  )
  select
    v_invoice_id,
    position,
    product_id,
    name,
    uom,
    qty,
    price,
    discount_type,
    discount_value,
    gst_percent
  from public.document_items
  where document_id = v_quote.id
  order by position asc;

  -- Mark quotation as converted and link it to the created invoice
  update public.documents
    set status = 'converted',
        converted_to_id = v_invoice_id
    where id = v_quote.id;

  return v_invoice_id;
end;
$$;
