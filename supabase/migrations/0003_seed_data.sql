-- ============================================================================
-- Rehman Agro Traders — Seed Data
-- Safe to run multiple times (uses ON CONFLICT / conditional inserts).
-- ============================================================================

-- 1. Business Settings (singleton row id = 1)
insert into public.business_settings (
  id,
  business_name,
  owner_name,
  phone,
  email,
  address,
  ntn,
  strn,
  header_image_url,
  logo_url,
  default_gst_percent,
  always_allow_discounts,
  default_discount_type,
  default_note,
  quotation_prefix,
  invoice_prefix,
  next_quotation_number,
  next_invoice_number
)
values (
  1,
  'REHMAN AGRO TRADERS',
  'Muhammad Yasir Arfat',
  '0300-2324203',
  'yasirarfat0448@gmail.com',
  'Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Pakistan',
  '7310235',
  '',
  '/seed-assets/Header.png',
  '/seed-assets/logo.png',
  18.00,
  true,
  'percent',
  E'1. Validity: 7 days from quotation date.\n2. Prices include standard loading at Kalar Wali warehouse unless freight is specified.',
  'QT-2026-',
  'INV-2026-',
  1,
  1
)
on conflict (id) do nothing;

-- 2. Default Signatures (pointing to local seed placeholders until uploaded to Storage)
insert into public.signatures (label, image_url)
select v.label, v.image_url
from (
  values
    ('Rehman', '/seed-assets/signatures-rehman.png'),
    ('Yasir', '/seed-assets/signatures-yasir.png')
) as v(label, image_url)
where not exists (
  select 1 from public.signatures s where lower(s.label) = lower(v.label)
);

-- 3. Seed Customer: PAKGEN LIMITED
insert into public.customers (
  company_name,
  manager_name,
  phone,
  address,
  ntn,
  strn,
  email,
  notes
)
select
  'PAKGEN LIMITED',
  'Procurement Department',
  '',
  '365MW Thermal Mehmood Kot Muzaffargarh',
  '0786-171-7',
  '04-09-9999-105-82',
  null,
  'Corporate power plant account — thermal station supply.'
where not exists (
  select 1 from public.customers where company_name = 'PAKGEN LIMITED'
);

-- 4. Seed Products
insert into public.products (
  name,
  brand,
  category,
  packing,
  uom,
  price,
  image_url,
  in_stock,
  show_on_website,
  sort_order
)
select v.name, v.brand, v.category, v.packing, v.uom, v.price, v.image_url, v.in_stock, v.show_on_website, v.sort_order
from (
  values
    ('Sarsabz NP 50kg Bag', 'Fatima', 'fertilizer', '50kg Woven Bag', 'Bag', 10975.00, '/images/products/sarsabz-np-50kg.jpg', true, true, 1),
    ('Urea 50kg Bag Engro/FFC', 'Engro / FFC', 'fertilizer', '50kg Woven Bag', 'Bag', 4800.00, '/images/products/urea-50kg.jpg', true, true, 2),
    ('Pakarab CAN 50kg Bag', 'Fatima', 'fertilizer', '50kg Woven Bag', 'Bag', 4375.00, '/images/products/pakarab-can-50kg.jpg', true, true, 3),
    ('Engro Zarkhez Plus 8:23:18 50kg Bag', 'Engro', 'fertilizer', '50kg Woven Bag', 'Bag', 12310.00, '/images/products/engro-zarkhez-plus-50kg.jpg', true, true, 4),
    ('SOP 25kg Bag', 'Engro', 'fertilizer', '25kg Bag', 'Bag', 8670.00, '/images/products/sop-25kg.jpg', true, true, 5),
    ('Zinc 33% Kgs', 'FFC', 'fertilizer', 'Per Kg', 'Kgs', 570.00, '/images/products/zinc-33-kg.jpg', true, true, 6),
    ('Fertera FMC Kgs', 'FMC', 'pesticide', 'Per Kg', 'Kgs', 380.00, '/images/products/fertera-fmc.jpg', true, true, 7)
) as v(name, brand, category, packing, uom, price, image_url, in_stock, show_on_website, sort_order)
where not exists (
  select 1 from public.products p where p.name = v.name
);
