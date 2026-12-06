/*
 * Which Supabase project the website talks to.
 * 1) projectId  : Supabase Dashboard > Project Settings > General > Project ID
 * 2) publicAnonKey: Dashboard > Project Settings > API Keys > "Legacy" tab > anon key (starts with eyJ)
 * The anon key is public by design. NEVER put a service_role key in this file.
 */
export const projectId = "pvdkydzahahzqtdlpvoc"
export const publicAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB2ZGt5ZHphaGFoenF0ZGxwdm9jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NjQ5MTYsImV4cCI6MjExMTU0MDkxNn0.pSckczFw7ZzL-CWBbg-vSEQgAG3fm0FZM8lXkPjeBEA"

if (publicAnonKey.startsWith("PASTE_")) {
  throw new Error(
    "Set your Supabase anon key in src/config/supabaseProject.ts (see the comment at the top of that file).",
  )
}
