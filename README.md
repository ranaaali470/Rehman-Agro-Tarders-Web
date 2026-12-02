# Rehman Agro Traders — Storefront & Admin Portal

Production web application for **Rehman Agro Traders** (Kalar Wali, Tehsil Jatoi, District Muzaffargarh, Pakistan) — authorized dealer of FFC, Engro, and Fatima agricultural inputs.

## Features

### Public Storefront (`/`)
- Agriculture hero, authorized brand strip (**FFC, Engro, Fatima**), category cards (**Fertilizers, Pesticides, Seeds**), and live product catalog (`show_on_website = true`).
- Live search, category chips, and brand filters.
- **Quote Basket & Request Quote** slide-over drawer storing inquiries in `quote_requests` (accessible directly from the Admin Dashboard with one-click **"Create Quotation"** pre-fill) plus direct WhatsApp chat (`0300-2324203`).
- Full SEO: canonical metadata, Open Graph & Twitter tags, `/sitemap.xml`, `/robots.txt`, `LocalBusiness` JSON-LD structured data, `next/image`, and `prefers-reduced-motion` support.

### Private Admin Portal (`/admin`)
- **Email/Password Admin Auth** via Supabase Auth + Next.js 16 `src/proxy.ts` protection & PostgreSQL Row Level Security.
- **Dashboard (`/admin`)**: Monthly KPIs (quotations, invoices, total sales, outstanding balance net of payments), 6-month Quoted vs Invoiced activity chart, quick actions, website Quote Requests inbox, and recent documents.
- **Customers (`/admin/customers`, `/admin/customers/[id]`)**: Searchable directory, add/edit side drawer, delete confirmation, and customer profile page with Call/WhatsApp actions and Quotations/Invoices tabs.
- **Products (`/admin/products`)**: Full CRUD with Supabase Storage image upload (`product-images` bucket), custom UOM presets, category filters, and optimistic **In Stock** & **Show on Website** switches.
- **Quotation & Invoice Builder (`/admin/quotations/new`, `/admin/quotations/[id]/edit`, `/admin/invoices/...`)**:
  - Single shared pure calculation engine (`src/lib/calculations.ts`) covered by Vitest unit tests.
  - Searchable customer picker + inline **Add new customer** drawer.
  - Catalog item picker + custom line items, reorder/delete rows, **"Same GST"** toggle, `always_allow_discounts` support, overall discount (`%`/`PKR`) applied proportionally before GST, other tax %, other charges, notes, and signature selector.
  - Pixel-faithful **Times New Roman A4 Preview** (letterhead banner, Ref#/NTN & Date/STRN, underlined title, Billed To box, 9-column bordered table padded to ≥10 rows, `"Seller Signatures :"` image over line, double-bottom-bordered **GRAND TOTAL**).
  - **Download PDF** (`{Title}_{Ref}.pdf` via `html2pdf.js`), **Print** (`@media print` A4 stylesheet), **Share via WhatsApp** (Web Share API with PDF file, fallback to download + `wa.me`), **Duplicate**, and atomic single-transaction **Convert to Invoice** (`convert_quotation_to_invoice` RPC).
  - Confirmation guard before editing an already-**Paid** invoice, plus payment recording on invoice detail pages.
- **Settings (`/admin/settings`)**: Business profile, document defaults & numbering prefixes, `always_allow_discounts` toggle, default discount type, signature upload/replace/delete, and header banner / logo upload (`business-assets` bucket).

---

## Local Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Set these variables in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`) — Public API key from Supabase Project Settings → API
- `SUPABASE_SERVICE_ROLE_KEY` — *Only needed locally* to run `npm run seed:assets` (never expose publicly)
- `NEXT_PUBLIC_SITE_URL` — Site origin (e.g. `http://localhost:3000` locally, `https://rehmanagrotraders.pk` in production)
- `NEXT_PUBLIC_WHATSAPP_NUMBER` — WhatsApp number in international digits without `+` (e.g. `923002324203`)

### 3. Apply Supabase SQL Migrations & Seed Data
In your Supabase Dashboard → **SQL Editor**, run the 3 migration files in order:
1. `supabase/migrations/0001_initial_schema.sql` — Tables, constraints, indexes, strict RLS policies, and atomic RPCs (`allocate_document_ref`, `convert_quotation_to_invoice`)
2. `supabase/migrations/0002_storage_buckets.sql` — `product-images` & `business-assets` storage buckets + RLS policies
3. `supabase/migrations/0003_seed_data.sql` — Business settings (NTN `7310235`), `Rehman` & `Yasir` signatures, `PAKGEN LIMITED` customer, and 7 core products

### 4. Create Your Admin Account
1. Open Supabase Dashboard → **Authentication → Providers → Email** and disable public sign-ups (**Allow new users to sign up: OFF**).
2. Go to **Authentication → Users → Add user** and create your admin email & password (check **Auto Confirm User**).

### 5. Upload Original Brand & Signature Assets
Drop your real files into `public/seed-assets/` replacing the placeholders:
- `Header.png` (letterhead banner, ~1200×240px)
- `logo.png`
- `signatures-rehman.png`
- `signatures-yasir.png`

Then upload them to Supabase Storage and link them in your database:
```bash
npm run seed:assets
```

### 6. Run Locally & Verify
```bash
npm test            # Run Vitest unit tests for calculations
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint
npm run dev         # Start development server at http://localhost:3000
```

---

## Deployment Notes (Cloudflare + Supabase)

### 1. Supabase Production Checklist
- Ensure all 3 SQL migrations in `supabase/migrations/` are applied to your production Supabase project.
- Confirm RLS is enabled on all 8 tables (`business_settings`, `signatures`, `customers`, `products`, `documents`, `document_items`, `quote_requests`, `payments`).
- In Supabase **Authentication → URL Configuration**, set **Site URL** to your production domain (e.g. `https://rehmanagrotraders.pk`).
- Confirm public user registration is disabled so only admin users created in the Supabase Dashboard can log in.

### 2. Deploying Next.js to Cloudflare Workers / Pages (`@opennextjs/cloudflare`)
Cloudflare's recommended adapter for Next.js App Router (including Server Actions and `src/proxy.ts`) is **OpenNext for Cloudflare** (`@opennextjs/cloudflare`):

1. Install the adapter & Wrangler CLI:
   ```bash
   npm install -D @opennextjs/cloudflare wrangler
   ```
2. Add a `wrangler.jsonc` at the project root pointing to `.open-next/worker.js` and `.open-next/assets` with `compatibility_flags: ["nodejs_compat"]`.
3. Configure your production environment variables in **Cloudflare Dashboard → Workers & Pages → Settings → Variables and Secrets** (never commit `.env.local`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_SITE_URL` (your production HTTPS domain)
   - `NEXT_PUBLIC_WHATSAPP_NUMBER`
   *(Do **not** set `SUPABASE_SERVICE_ROLE_KEY` in Cloudflare runtime — it is only used for local asset seeding.)*
4. Build and deploy:
   ```bash
   npx opennextjs-cloudflare build
   npx opennextjs-cloudflare deploy
   ```
5. Attach your custom domain in Cloudflare DNS (orange-cloud proxied) with SSL/TLS mode set to **Full (strict)**.
