# Seed Brand Assets

Replace these placeholder files with your original Rehman Agro Traders assets:

- `Header.png` — Letterhead banner (recommended `1200×240px` PNG)
- `logo.png` — Square/horizontal brand mark (`512×512px` PNG)
- `signatures-rehman.png` — Rehman signature on transparent background
- `signatures-yasir.png` — Yasir signature on transparent background

After dropping your real files into this directory, configure `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, then run:

```bash
npm run seed:assets
```

This uploads all four images to the Supabase Storage `business-assets` bucket and updates your `business_settings` and `signatures` rows automatically.
