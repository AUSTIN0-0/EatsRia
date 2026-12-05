/*
 * Which Supabase project the website talks to.
 * 1) projectId  : Supabase Dashboard > Project Settings > General > Project ID
 * 2) publicAnonKey: Dashboard > Project Settings > API Keys > "Legacy" tab > anon key (starts with eyJ)
 * The anon key is public by design. NEVER put a service_role key in this file.
 */
export const projectId = "pvdkydzahahzqtdlpvoc"
export const publicAnonKey = "PASTE_YOUR_ANON_KEY_HERE"

if (publicAnonKey.startsWith("PASTE_")) {
  throw new Error(
    "Set your Supabase anon key in src/config/supabaseProject.ts (see the comment at the top of that file).",
  )
}
