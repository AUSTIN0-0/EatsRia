import { createClient } from "@supabase/supabase-js"
import { projectId, publicAnonKey } from "../config/supabaseProject"

export const supabase = createClient(`https://${projectId}.supabase.co`, publicAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: "pkce",
  },
})

export const supabasePublicKey = publicAnonKey

export const backendApiUrl = `https://${projectId}.supabase.co/functions/v1/make-server-ace761ff`
