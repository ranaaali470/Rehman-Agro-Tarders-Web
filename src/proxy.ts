import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run auth session refresh & admin route protection on app routes,
     * skipping static assets and image optimization endpoints.
     */
    "/((?!_next/static|_next/image|favicon.ico|seed-assets|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
