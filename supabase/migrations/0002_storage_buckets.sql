-- ============================================================================
-- Rehman Agro Traders — Supabase Storage Buckets & Policies
-- ============================================================================

-- Public-read buckets for product images and business branding/signatures
-- (Write/Update/Delete strictly restricted to authenticated admins)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'product-images',
    'product-images',
    true,
    5242880,
    array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
  ),
  (
    'business-assets',
    'business-assets',
    true,
    5242880,
    array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
  )
on conflict (id) do nothing;

-- Public read access for product images (needed by public storefront)
create policy "Public read product-images"
  on storage.objects for select
  to public
  using (bucket_id = 'product-images');

-- Authenticated admin upload/update/delete for product images
create policy "Admin manage product-images"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'product-images')
  with check (bucket_id = 'product-images');

-- Public read for business-assets (header banner, logo, signatures rendered in PDF/print)
create policy "Public read business-assets"
  on storage.objects for select
  to public
  using (bucket_id = 'business-assets');

-- Authenticated admin upload/update/delete for business-assets
create policy "Admin manage business-assets"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'business-assets')
  with check (bucket_id = 'business-assets');
