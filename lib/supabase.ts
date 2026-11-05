import { createClient, SupabaseClient } from "@supabase/supabase-js"

/*
  Created on first use, not at import time: `next build` imports every API route while
  collecting page data, and a missing env var must not fail the whole build.
*/
let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
    if (!client) {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!url || !key) {
            throw new Error("Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
        }
        client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    }
    return client;
}

/* Same API as a normal client (`supabase.storage.from(...)`), resolved lazily. */
export const supabase = new Proxy({} as SupabaseClient, {
    get: (_target, prop) => Reflect.get(getClient(), prop),
});
