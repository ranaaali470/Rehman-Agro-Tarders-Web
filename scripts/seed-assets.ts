/**
 * Uploads local brand assets from /public/seed-assets into Supabase Storage
 * (`business-assets` bucket) and updates business_settings + signatures URLs.
 *
 * Usage:
 *   1. Drop your real Header.png, logo.png, signatures-rehman.png, signatures-yasir.png
 *      into /public/seed-assets/
 *   2. Ensure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in .env.local
 *   3. Run: npm run seed:assets
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment / .env.local"
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const BUCKET = "business-assets";
const SEED_DIR = path.resolve(process.cwd(), "public", "seed-assets");

interface AssetSpec {
  localFile: string;
  storagePath: string;
  contentType: string;
}

const ASSETS: AssetSpec[] = [
  { localFile: "Header.png", storagePath: "branding/Header.png", contentType: "image/png" },
  { localFile: "logo.png", storagePath: "branding/logo.png", contentType: "image/png" },
  {
    localFile: "signatures-rehman.png",
    storagePath: "signatures/signatures-rehman.png",
    contentType: "image/png",
  },
  {
    localFile: "signatures-yasir.png",
    storagePath: "signatures/signatures-yasir.png",
    contentType: "image/png",
  },
];

async function uploadAsset(spec: AssetSpec): Promise<string | null> {
  const filePath = path.join(SEED_DIR, spec.localFile);
  if (!fs.existsSync(filePath)) {
    console.warn(`Skipping ${spec.localFile} — file not found in public/seed-assets/`);
    return null;
  }

  const buffer = fs.readFileSync(filePath);
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(spec.storagePath, buffer, {
      contentType: spec.contentType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Failed uploading ${spec.localFile}: ${error.message}`);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(spec.storagePath);
  console.log(`Uploaded ${spec.localFile} -> ${data.publicUrl}`);
  return data.publicUrl;
}

async function main() {
  console.log("Uploading Rehman Agro Traders brand & signature assets to Supabase Storage...");

  const headerUrl = await uploadAsset(ASSETS[0]);
  const logoUrl = await uploadAsset(ASSETS[1]);
  const rehmanSigUrl = await uploadAsset(ASSETS[2]);
  const yasirSigUrl = await uploadAsset(ASSETS[3]);

  if (headerUrl || logoUrl) {
    const updatePayload: Record<string, string> = {};
    if (headerUrl) updatePayload.header_image_url = headerUrl;
    if (logoUrl) updatePayload.logo_url = logoUrl;

    const { error } = await supabase
      .from("business_settings")
      .update(updatePayload)
      .eq("id", 1);

    if (error) {
      throw new Error(`Failed updating business_settings: ${error.message}`);
    }
    console.log("Updated business_settings with uploaded header/logo URLs.");
  }

  const sigUpdates: Array<{ label: string; url: string | null }> = [
    { label: "Rehman", url: rehmanSigUrl },
    { label: "Yasir", url: yasirSigUrl },
  ];

  for (const sig of sigUpdates) {
    if (!sig.url) continue;
    const { data: existing } = await supabase
      .from("signatures")
      .select("id")
      .ilike("label", sig.label)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("signatures")
        .update({ image_url: sig.url })
        .eq("id", existing.id);
      if (error) throw new Error(`Failed updating signature ${sig.label}: ${error.message}`);
      console.log(`Updated "${sig.label}" signature URL.`);
    } else {
      const { error } = await supabase
        .from("signatures")
        .insert({ label: sig.label, image_url: sig.url });
      if (error) throw new Error(`Failed inserting signature ${sig.label}: ${error.message}`);
      console.log(`Inserted "${sig.label}" signature.`);
    }
  }

  console.log("Done!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
