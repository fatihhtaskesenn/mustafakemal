import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseConfig, isSupabaseConfigured } from "./config";

export async function createClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const { url, anonKey } = getSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component contexts cannot mutate cookies directly.
          }
        },
      },
    }
  );
}

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY so admin
 * server actions, pages, and API routes (authenticated via custom PIN/session
 * cookies) bypass RLS safely on the server. Falls back to anon client if
 * SUPABASE_SERVICE_ROLE_KEY is not configured.
 */
export async function createAdminClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const { url } = getSupabaseConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!serviceRoleKey) {
    return createClient();
  }

  return createSupabaseClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
