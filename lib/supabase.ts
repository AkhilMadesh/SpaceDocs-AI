import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? "";

// Cookie-based browser client. The middleware reads the same cookies to
// protect /dashboard on the server.
export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
