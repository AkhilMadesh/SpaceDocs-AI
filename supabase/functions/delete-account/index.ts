import { createClient } from "npm:@supabase/supabase-js@2";

// Deletes the signed-in user's account and all of their data:
// 1. files in the `documents` bucket under the user's folder
// 2. rows in every user table
// 3. the auth user
// This is the only Edge Function that uses the service role key. It is self-contained:
// paste this whole file into the Supabase dashboard (Edge Functions > delete-account).
// SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are built-in secrets.

const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"];

type OriginState = string | null; // null = non-browser caller, "" = blocked origin, string = allowed origin

function getAllowedOrigins(): string[] {
  const configured = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
}

function readOrigin(req: Request): OriginState {
  const origin = req.headers.get("origin");
  if (origin === null) return null;
  return getAllowedOrigins().includes(origin) ? origin : "";
}

function corsHeaders(origin: OriginState): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status: number, origin: OriginState) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

// Tables that hold user data. Each row is owned by `user_id`.
const USER_TABLES = [
  "document_chunks",
  "chat_history",
  "summaries",
  "translations",
  "documents",
  "collections",
];

Deno.serve(async (req: Request) => {
  const origin = readOrigin(req);

  if (req.method === "OPTIONS") {
    if (origin === "") return new Response(null, { status: 403, headers: { Vary: "Origin" } });
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (origin === "") {
    console.error("Blocked request from origin not in ALLOWED_ORIGINS");
    return json({ error: "This site is not allowed to use this service." }, 403, null);
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405, origin);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return json({ error: "You must be signed in to delete your account." }, 401, origin);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !supabaseAnonKey) {
      console.error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
      return json({ error: "The service is not configured. Please contact support." }, 500, origin);
    }
    if (!serviceRoleKey) {
      console.error("Missing SUPABASE_SERVICE_ROLE_KEY");
      return json({ error: "Account deletion is not set up yet. Please contact support." }, 500, origin);
    }

    // Confirm who the caller is. The user id comes from the verified token only.
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    if (authError || !user) {
      return json({ error: "Your session is not valid. Please sign in again." }, 401, origin);
    }
    const userId = user.id;

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Files in the user's storage folder (folder name = user id).
    try {
      const { data: files, error: listError } = await admin.storage
        .from("documents")
        .list(userId, { limit: 1000 });
      if (listError) {
        console.error("Storage list failed:", listError.message);
        return json({ error: "Could not delete your files. Please try again." }, 500, origin);
      }
      if (files && files.length > 0) {
        const paths = files.map((f) => `${userId}/${f.name}`);
        const { error: removeError } = await admin.storage.from("documents").remove(paths);
        if (removeError) {
          console.error("Storage remove failed:", removeError.message);
          return json({ error: "Could not delete your files. Please try again." }, 500, origin);
        }
      }
    } catch (err) {
      console.error("Storage cleanup error:", err instanceof Error ? err.message : String(err));
      return json({ error: "Could not delete your files. Please try again." }, 500, origin);
    }

    // 2. Data rows. Delete documents before collections (documents.collection_id).
    for (const table of USER_TABLES) {
      const { error: deleteError } = await admin.from(table).delete().eq("user_id", userId);
      if (deleteError) {
        console.error(`Delete from ${table} failed:`, deleteError.message);
        return json({ error: "Could not delete your data. Please try again." }, 500, origin);
      }
    }
    const { error: profileError } = await admin.from("profiles").delete().eq("id", userId);
    if (profileError) {
      console.error("Delete from profiles failed:", profileError.message);
      // The auth user delete below also removes the profile by cascade.
    }

    // 3. The auth user.
    const { error: authDeleteError } = await admin.auth.admin.deleteUser(userId);
    if (authDeleteError) {
      console.error("Auth user delete failed:", authDeleteError.message);
      return json({ error: "Could not delete your account. Please try again." }, 500, origin);
    }

    return json({ ok: true }, 200, origin);
  } catch (err) {
    console.error("delete-account error:", err instanceof Error ? err.message : String(err));
    return json({ error: "Could not delete your account. Please try again." }, 500, origin);
  }
});
