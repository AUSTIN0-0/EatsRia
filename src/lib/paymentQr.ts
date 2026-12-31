import { supabase } from "./supabaseClient"

export const paymentQrPublicUrl = (path: string) =>
  path ? supabase.storage.from("payment-qr-codes").getPublicUrl(path).data.publicUrl : ""
