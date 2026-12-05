import { CartItem, Order, PaymentStatus } from "../types"

export const asset = "/assets"

export const sanitizeContact = (value: string) => value.replace(/\D/g, "").slice(0, 11)

export const isValidContact = (value: string) => /^\d{11}$/.test(value)

export const contactErrorMessage = "Contact number must contain exactly 11 digits. Numbers only."

export const normalizePaymentMethod = (method: string): Order["paymentMethod"] =>
  method === "Metrobank Bank" + " Transfer" ? "Metrobank" : (method as Order["paymentMethod"])

export const paymentMethodLabel = (method: Order["paymentMethod"]) =>
  method === "COD/COP" ? "Cash on Delivery" : method === "Maribank" ? "MariBank" : method

export const paymentStatusLabel = (status: PaymentStatus) =>
  status === "COD/COP" ? "Pay upon delivery / pickup" : status

export const paymentSummaryLabel = (order: Pick<Order, "paymentMethod" | "paymentStatus">) =>
  order.paymentMethod === "COD/COP"
    ? "Cash on Delivery / Pickup"
    : `${paymentMethodLabel(order.paymentMethod)} · ${paymentStatusLabel(order.paymentStatus)}`

export const safeProductImage = (value?: string) => value?.trim() || "/assets/shop/floral-cake.jpg"

export const formatOrderDateTime = (value?: string) => {
  if (!value) return "Date unavailable"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Date unavailable"
  const options = { timeZone: "Asia/Manila" } as const
  const dateLabel = date.toLocaleDateString("en-US", {
    ...options,
    month: "long",
    day: "numeric",
    year: "numeric",
  })
  const timeLabel = date.toLocaleTimeString("en-US", {
    ...options,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
  return `${dateLabel} · ${timeLabel}`
}

export const orderDateTimeLabel = (order: Pick<Order, "createdAt" | "date">) =>
  order.createdAt ? formatOrderDateTime(order.createdAt) : order.date || "Date unavailable"

export const cartSignature = (
  item: Pick<
    CartItem,
    "id" | "flavor" | "size" | "frosting" | "design" | "message" | "cupcakeDesign"
  >,
) =>
  [
    item.id,
    item.flavor,
    item.size,
    item.frosting,
    item.design,
    item.message,
    item.cupcakeDesign,
  ].join("|")

export function readStoredArray<T>(key: string, fallback: T[]): T[] {
  try {
    const value = localStorage.getItem(key)
    if (!value) return fallback
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? (parsed as T[]) : fallback
  } catch {
    return fallback
  }
}

export function readGuestSessionArray<T>(key: string): T[] {
  if (sessionStorage.getItem("eats-ria-guest-shopping") !== "true") return []
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(key) || "[]")
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

export function readStoredRecord(key: string): Record<string, boolean> {
  try {
    const value = localStorage.getItem(key)
    if (!value) return {}
    const parsed: unknown = JSON.parse(value)
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, boolean>)
      : {}
  } catch {
    return {}
  }
}
