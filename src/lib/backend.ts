import type { User } from "@supabase/supabase-js"
import {
  clearDevelopmentAdminSession,
  hasDevelopmentAdminSession,
  isDevelopmentAdminCredentials,
  startDevelopmentAdminSession,
} from "./developmentAdmin"
import { backendApiUrl, supabase, supabasePublicKey } from "./supabaseClient"

export type AccountProfile = {
  userId: string
  role: "CUSTOMER" | "ADMIN" | "STAFF"
  email: string
  fullName: string
  contact: string
  photo?: string
  active: boolean
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase()
  const isPublicRequest =
    path === "/store" ||
    path === "/health" ||
    path === "/auth/signup" ||
    (method === "POST" && path === "/guest/orders") ||
    (method === "GET" && /^\/guest\/orders\/[^/]+$/.test(path)) ||
    (method === "GET" && /^\/guest\/orders\/[^/]+\/messages$/.test(path)) ||
    (method === "POST" &&
      /^\/guest\/orders\/[^/]+\/(messages|balance-payment)$/.test(path)) ||
    (method === "GET" && /^\/reviews\/[^/]+$/.test(path))
  if (import.meta.env.MODE === "development" && hasDevelopmentAdminSession() && !isPublicRequest) {
    throw new Error(
      "Local admin preview only. Protected backend operations require a verified Supabase administrator.",
    )
  }
  const {
    data: { session },
  } = await supabase.auth.getSession()
  const headers = new Headers(options.headers)
  headers.set("apikey", supabasePublicKey)
  headers.set("Authorization", `Bearer ${session?.access_token || supabasePublicKey}`)
  if (
    options.body !== undefined &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json")
  }
  let response: Response
  try {
    response = await fetch(`${backendApiUrl}${path}`, {
      ...options,
      headers,
    })
  } catch {
    throw new Error(
      "The EATS Ria order service could not be reached. Confirm that the Supabase Edge Function is deployed, then retry.",
    )
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const fallback =
      response.status === 404
        ? "This EATS Ria backend endpoint is unavailable in the connected project. Deploy the matching Edge Function version, then retry."
        : `The backend request failed with status ${response.status}.`
    throw new Error(payload.error || payload.message || fallback)
  }
  return payload as T
}

export function customerProfileFromUser(user: User): AccountProfile {
  return {
    userId: user.id,
    role:
      user.app_metadata.role === "ADMIN"
        ? "ADMIN"
        : user.app_metadata.role === "STAFF"
          ? "STAFF"
          : "CUSTOMER",
    email: user.email || "",
    fullName: String(
      user.user_metadata.full_name ||
        user.user_metadata.name ||
        user.email?.split("@")[0] ||
        "Customer",
    ),
    contact: String(user.user_metadata.contact || ""),
    photo: String(user.user_metadata.avatar_url || user.user_metadata.picture || ""),
    active: true,
  }
}

export async function signIn(
  email: string,
  password: string,
  expectedRole?: "CUSTOMER" | "STAFF" | "ADMIN",
) {
  if (import.meta.env.MODE === "development" && isDevelopmentAdminCredentials(email, password)) {
    if (expectedRole !== "ADMIN") {
      throw new Error("This preview account is an administrator account.")
    }
    return {
      profile: startDevelopmentAdminSession(),
      backendWarning:
        "Local admin preview only. Protected backend operations require a verified Supabase administrator.",
      localPreview: true as const,
    }
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })
  if (error) {
    const message = error.message.toLowerCase()
    if (message.includes("email not confirmed")) {
      throw new Error("Please verify your email address before logging in.")
    }
    if (message.includes("banned") || message.includes("disabled")) {
      throw new Error("This account is disabled. Contact EATS Ria support for assistance.")
    }
    if (message.includes("too many") || message.includes("rate limit")) {
      throw new Error("Too many login attempts. Please wait and try again.")
    }
    if (
      message.includes("invalid login credentials") ||
      message.includes("invalid password")
    ) {
      throw new Error("Email or password is incorrect.")
    }
    throw error
  }
  const authenticated = data.user ? customerProfileFromUser(data.user) : null
  const hasAdminClaim = data.user?.app_metadata.role === "ADMIN"
  const hasStaffClaim = data.user?.app_metadata.role === "STAFF"
  let result: { profile: AccountProfile }
  try {
    result = await apiRequest<{ profile: AccountProfile }>("/auth/me")
  } catch (backendError) {
    if (!authenticated) {
      throw new Error("The authenticated account could not be loaded.")
    }
    if (hasAdminClaim || hasStaffClaim) {
      await supabase.auth.signOut()
      throw new Error("Administrative access could not be verified by the backend.")
    }
    if (expectedRole && authenticated.role !== expectedRole) {
      await supabase.auth.signOut()
      throw new Error(
        `This account is registered as ${authenticated.role.toLowerCase()}. Choose ${authenticated.role.toLowerCase()} instead.`,
      )
    }
    return {
      profile: authenticated,
      backendWarning:
        backendError instanceof Error
          ? backendError.message
          : "Account data is temporarily unavailable.",
    }
  }
  if (expectedRole && result.profile.role !== expectedRole) {
    await supabase.auth.signOut()
    throw new Error(
      `This account is registered as ${result.profile.role.toLowerCase()}. Choose ${result.profile.role.toLowerCase()} instead.`,
    )
  }
  if (
    (hasAdminClaim !== (result.profile.role === "ADMIN") ||
      hasStaffClaim !== (result.profile.role === "STAFF") ||
      ((hasAdminClaim || hasStaffClaim) && !result.profile.active))
  ) {
    await supabase.auth.signOut()
    throw new Error("Administrator access could not be verified by the backend.")
  }
  return result
}

export async function signUp(payload: Record<string, unknown>) {
  return apiRequest<{ profile: AccountProfile }>("/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function signOut() {
  clearDevelopmentAdminSession()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function signInWithGoogle() {
  const redirectUrl = new URL(window.location.href)
  redirectUrl.search = ""
  redirectUrl.hash = ""

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectUrl.toString(),
      queryParams: {
        access_type: "offline",
        prompt: "select_account",
      },
    },
  })
  if (error) {
    const message = error.message.toLowerCase()
    if (message.includes("provider") || message.includes("oauth")) {
      throw new Error("Google sign-in is unavailable right now. Please try again later.")
    }
    throw new Error("Google sign-in could not be completed.")
  }
  if (!data.url) throw new Error("Google sign-in could not be started.")
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}${window.location.pathname}?reset-password=1`,
  })
  if (error) {
    const message = error.message.toLowerCase()
    if (message.includes("rate limit")) {
      throw new Error("Too many reset requests were sent. Please wait before trying again.")
    }
    if (message.includes("invalid email")) {
      throw new Error("Please enter a valid email address.")
    }
    throw error
  }
}

export async function setRecoveredPassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) {
    if (error.message.toLowerCase().includes("session") || error.message.toLowerCase().includes("token")) {
      throw new Error("This password reset link has expired or is invalid. Request a new reset email.")
    }
    if (error.message.toLowerCase().includes("password")) {
      throw new Error("The new password is invalid or does not meet account security requirements.")
    }
    throw error
  }
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user?.email) throw new Error("No authenticated customer was found.")
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  })
  if (verifyError) throw new Error("Current password is incorrect.")
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
}

export { supabase }
