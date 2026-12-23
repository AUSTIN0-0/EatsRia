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
  role: "CUSTOMER" | "ADMIN"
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
  if (options.body !== undefined && !headers.has("Content-Type")) {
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
        ? "The EATS Ria backend is not deployed in the connected project."
        : `The backend request failed with status ${response.status}.`
    throw new Error(payload.error || payload.message || fallback)
  }
  return payload as T
}

export function customerProfileFromUser(user: User): AccountProfile {
  return {
    userId: user.id,
    role: user.app_metadata.role === "ADMIN" ? "ADMIN" : "CUSTOMER",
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

export async function signIn(email: string, password: string) {
  if (import.meta.env.MODE === "development" && isDevelopmentAdminCredentials(email, password)) {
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
    if (
      message.includes("invalid login credentials") ||
      message.includes("invalid password") ||
      message.includes("email not confirmed")
    ) {
      throw new Error(
        message.includes("email not confirmed")
          ? "Please verify your email address before logging in."
          : "Email or password is incorrect.",
      )
    }
    throw error
  }
  const authenticated = data.user ? customerProfileFromUser(data.user) : null
  const hasAdminClaim = data.user?.app_metadata.role === "ADMIN"
  let result: { profile: AccountProfile }
  try {
    result = await apiRequest<{ profile: AccountProfile }>("/auth/me")
  } catch (backendError) {
    if (!authenticated) {
      throw new Error("The authenticated account could not be loaded.")
    }
    if (hasAdminClaim) {
      await supabase.auth.signOut()
      throw new Error("Administrator access could not be verified by the backend.")
    }
    return {
      profile: authenticated,
      backendWarning:
        backendError instanceof Error
          ? backendError.message
          : "Account data is temporarily unavailable.",
    }
  }
  if (
    hasAdminClaim !== (result.profile.role === "ADMIN") ||
    (hasAdminClaim && !result.profile.active)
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
  const popup = window.open(
    "about:blank",
    "eats-ria-google-sign-in",
    "popup=yes,width=520,height=700",
  )
  if (!popup) {
    throw new Error("Allow pop-ups for EATS Ria to continue with Google.")
  }

  const redirectUrl = new URL(window.location.href)
  redirectUrl.search = ""
  redirectUrl.hash = ""

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectUrl.toString(),
      skipBrowserRedirect: true,
      queryParams: {
        access_type: "offline",
        prompt: "select_account",
      },
    },
  })
  if (error || !data.url) {
    popup.close()
    throw error || new Error("Google sign-in could not be started.")
  }

  popup.location.replace(data.url)

  await new Promise<void>((resolve, reject) => {
    const startedAt = Date.now()
    let checking = false
    const timer = window.setInterval(async () => {
      if (checking) return
      if (popup.closed) {
        window.clearInterval(timer)
        reject(new Error("Google sign-in was cancelled."))
        return
      }
      if (Date.now() - startedAt > 120_000) {
        window.clearInterval(timer)
        popup.close()
        reject(new Error("Google sign-in timed out. Please try again."))
        return
      }

      checking = true
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession()
        if (!session) return
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
        })
        if (sessionError) throw sessionError
        window.clearInterval(timer)
        popup.close()
        resolve()
      } catch {
        // The callback window may still be exchanging its PKCE code.
      } finally {
        checking = false
      }
    }, 500)
  })
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}${window.location.pathname}?reset-password=1`,
  })
  if (error) throw error
}

export async function setRecoveredPassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error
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
