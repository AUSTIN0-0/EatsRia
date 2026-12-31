type CheckoutPaymentData = {
  address?: unknown
  deliveryCity?: unknown
  fulfillment?: unknown
}

export function isPaterosDelivery(data: CheckoutPaymentData): boolean {
  if (
    data.fulfillment !== "Delivery" ||
    String(data.deliveryCity || "").trim().toLowerCase() !== "pateros"
  ) {
    return false
  }

  const addressCity = String(data.address || "")
    .split(",")
    .at(-1)
    ?.trim()
    .split(/\s+/)[0]
    .toLowerCase()

  return addressCity === "pateros"
}
