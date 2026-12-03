-- ============================================================================
-- 0004_public_document_verification.sql
-- Secure public verification RPC for QR-code slip verification (/verify/[id]).
-- Keeps strict RLS intact on documents/document_items/business_settings/signatures
-- while allowing anyone with a valid document UUID or exact Ref# to verify a single slip.
-- ============================================================================

create or replace function public.get_public_document_verification(p_lookup text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lookup text := trim(coalesce(p_lookup, ''));
  v_doc record;
  v_items jsonb;
  v_settings jsonb;
  v_signature jsonb;
begin
  if v_lookup = '' then
    return null;
  end if;

  -- Match either exact UUID or exact ref_number (case-insensitive)
  if v_lookup ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into v_doc
    from public.documents
    where id = v_lookup::uuid
    limit 1;
  else
    select * into v_doc
    from public.documents
    where lower(ref_number) = lower(v_lookup)
    order by created_at desc
    limit 1;
  end if;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', di.id,
        'document_id', di.document_id,
        'position', di.position,
        'product_id', di.product_id,
        'name', di.name,
        'uom', di.uom,
        'qty', di.qty,
        'price', di.price,
        'discount_type', di.discount_type,
        'discount_value', di.discount_value,
        'gst_percent', di.gst_percent
      )
      order by di.position asc
    ),
    '[]'::jsonb
  )
  into v_items
  from public.document_items di
  where di.document_id = v_doc.id;

  select jsonb_build_object(
    'id', bs.id,
    'business_name', bs.business_name,
    'owner_name', bs.owner_name,
    'phone', bs.phone,
    'email', bs.email,
    'address', bs.address,
    'ntn', bs.ntn,
    'strn', bs.strn,
    'header_image_url', bs.header_image_url,
    'logo_url', bs.logo_url
  )
  into v_settings
  from public.business_settings bs
  where bs.id = 1
  limit 1;

  if v_doc.signature_id is not null then
    select jsonb_build_object(
      'id', s.id,
      'label', s.label,
      'image_url', s.image_url
    )
    into v_signature
    from public.signatures s
    where s.id = v_doc.signature_id
    limit 1;
  else
    v_signature := null;
  end if;

  return jsonb_build_object(
    'document', jsonb_build_object(
      'id', v_doc.id,
      'type', v_doc.type,
      'ref_number', v_doc.ref_number,
      'title', v_doc.title,
      'date', v_doc.date,
      'status', v_doc.status,
      'customer_name', v_doc.customer_name,
      'customer_address', v_doc.customer_address,
      'customer_ntn', v_doc.customer_ntn,
      'customer_strn', v_doc.customer_strn,
      'overall_discount_type', v_doc.overall_discount_type,
      'overall_discount_value', v_doc.overall_discount_value,
      'other_tax_percent', v_doc.other_tax_percent,
      'other_charges', v_doc.other_charges,
      'sub_total', v_doc.sub_total,
      'discount_total', v_doc.discount_total,
      'gst_total', v_doc.gst_total,
      'grand_total', v_doc.grand_total,
      'note', v_doc.note,
      'created_at', v_doc.created_at
    ),
    'items', v_items,
    'settings', v_settings,
    'signature', v_signature
  );
end;
$$;

revoke all on function public.get_public_document_verification(text) from public;
grant execute on function public.get_public_document_verification(text) to anon, authenticated;
