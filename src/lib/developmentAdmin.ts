const DEVELOPMENT_ADMIN_SESSION_KEY = "eats-ria-development-admin"

export const DEVELOPMENT_ADMIN_EMAIL = "admin@eatsria.ph"
// Local preview only (MODE === "development"). The password is no longer stored in source:
// set VITE_DEV_ADMIN_PASSWORD in your untracked .env.local to enable the preview login.
// With no value set, the preview login is disabled.
const DEVELOPMENT_ADMIN_PASSWORD: string =
  (import.meta.env.VITE_DEV_ADMIN_PASSWORD as string | undefined) ?? ""

export const developmentAdminProfile = {
  userId: "development-admin",
  role: "ADMIN" as const,
  email: DEVELOPMENT_ADMIN_EMAIL,
  fullName: "EATS Ria Administrator",
  contact: "",
  active: true,
}

export function isDevelopmentAdminCredentials(email: string, password: string) {
  return (
    DEVELOPMENT_ADMIN_PASSWORD.length > 0 &&
    email.trim().toLowerCase() === DEVELOPMENT_ADMIN_EMAIL &&
    password === DEVELOPMENT_ADMIN_PASSWORD
  )
}

export function startDevelopmentAdminSession() {
  sessionStorage.setItem(DEVELOPMENT_ADMIN_SESSION_KEY, "true")
  return developmentAdminProfile
}

export function hasDevelopmentAdminSession() {
  return sessionStorage.getItem(DEVELOPMENT_ADMIN_SESSION_KEY) === "true"
}

export function clearDevelopmentAdminSession() {
  sessionStorage.removeItem(DEVELOPMENT_ADMIN_SESSION_KEY)
}
