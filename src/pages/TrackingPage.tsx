import { useEffect, useState } from "react"
import { Order, OrderStatus } from "../types"
import { Button, Icon, SectionTitle } from "../components/ui"
import { paymentSummaryLabel, safeProductImage } from "../utils/helpers"
import { apiRequest } from "../lib/backend"
import { paymentQrPublicUrl } from "../lib/paymentQr"
import { OrderConversation } from "../components/OrderConversation"

export function TrackingPage({
  orders,
  activeOrderId,
  requestCancel,
}: {
  orders: Order[]
  activeOrderId: string | null
  requestCancel: (id: string) => void
}) {
  const [order, setOrder] = useState(activeOrderId || "")
  const [searched, setSearched] = useState(false)
  const [trackedOrder, setTrackedOrder] = useState<Order>()
  const [trackedGuestToken, setTrackedGuestToken] = useState("")
  const [trackingError, setTrackingError] = useState("")
  const [trackingLoading, setTrackingLoading] = useState(false)
  const [businessSettings, setBusinessSettings] = useState<Record<string, string | boolean>>({})
  const [paymentSettingsError, setPaymentSettingsError] = useState("")
  const [balancePaymentProofData, setBalancePaymentProofData] = useState("")
  const [balancePaymentProofName, setBalancePaymentProofName] = useState("")
  const [balancePaymentError, setBalancePaymentError] = useState("")
  const [balancePaymentSaving, setBalancePaymentSaving] = useState(false)
  useEffect(() => {
    let active = true
    void apiRequest<{ business?: Record<string, string | boolean> }>("/store")
      .then(({ business }) => {
        if (active) {
          setBusinessSettings(business || {})
          setPaymentSettingsError("")
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setPaymentSettingsError(
            error instanceof Error
              ? error.message
              : "Payment settings could not be loaded.",
          )
        }
      })
    return () => {
      active = false
    }
  }, [])
  const trackOrder = async () => {
    if (trackingLoading || !order.trim()) return
    const orderId = order.trim().toUpperCase()
    setSearched(true)
    setTrackedOrder(undefined)
    setTrackedGuestToken("")
    setBalancePaymentProofData("")
    setBalancePaymentProofName("")
    setTrackingError("")
    setTrackingLoading(true)
    const guestToken = sessionStorage.getItem(`eats-ria-guest-order:${orderId}`)
    try {
      if (guestToken) {
        const result = await apiRequest<{ order: Order }>(
          `/guest/orders/${encodeURIComponent(orderId)}`,
          { headers: { "X-Guest-Order-Token": guestToken } },
        )
        setTrackedOrder(result.order)
        setTrackedGuestToken(guestToken)
      } else {
        const localOrder = orders.find(
          (item) => item.id.toUpperCase() === orderId && !item.isGuest,
        )
        if (localOrder) setTrackedOrder(localOrder)
      }
    } catch (error) {
      setTrackingError(
        error instanceof Error ? error.message : "Order tracking is temporarily unavailable.",
      )
    } finally {
      setTrackingLoading(false)
    }
  }
  const steps: OrderStatus[] = [
    ...(trackedOrder?.paymentMethod === "COD/COP"
      ? []
      : ["PENDING PAYMENT VERIFICATION" as OrderStatus]),
    "PENDING ADMIN CONFIRMATION",
    "ORDER CONFIRMED",
    "PREPARING",
    "READY FOR PICKUP / DELIVERY",
    "OUT FOR DELIVERY",
    "COMPLETED",
  ]
  const currentStep = trackedOrder ? steps.indexOf(trackedOrder.status) : -1
  const eligible =
    trackedOrder &&
    !trackedOrder.isHistorical &&
    !trackedOrder.isGuest &&
    ["ORDER CONFIRMED", "PREPARING"].includes(trackedOrder.status)
  const remainingBalance = trackedOrder
    ? Number(
        trackedOrder.remainingBalance ??
          (trackedOrder.paymentStatus === "PAID"
            ? 0
            : Math.max(
                0,
                Number(trackedOrder.total || 0) -
                  Number(trackedOrder.verifiedDownpayment || 0),
              )),
      )
    : 0
  const balanceDue =
    trackedOrder &&
    trackedOrder.paymentMethod !== "COD/COP" &&
    Number(trackedOrder.verifiedDownpayment || 0) > 0 &&
    remainingBalance > 0 &&
    (trackedOrder.balancePaymentStatus === "DUE" ||
      (!trackedOrder.balancePaymentStatus &&
        trackedOrder.paymentStatus === "DOWNPAYMENT VERIFIED"))
  const balanceProofPending =
    trackedOrder?.balancePaymentStatus === "FOR VERIFICATION"
  const qrPathKey =
    trackedOrder?.paymentMethod === "GCash"
      ? "gcashQrPath"
      : trackedOrder?.paymentMethod === "Metrobank"
        ? "metrobankQrPath"
        : trackedOrder?.paymentMethod === "Maribank"
          ? "maribankQrPath"
          : ""
  const balanceQrUrl = paymentQrPublicUrl(
    qrPathKey ? String(businessSettings[qrPathKey] || "") : "",
  )
  const updateTrackedOrder = (updated: Order) => {
    setTrackedOrder((current) =>
      current?.id === updated.id ? { ...current, ...updated } : current,
    )
  }
  const submitBalancePayment = async () => {
    if (
      !trackedOrder ||
      !balanceDue ||
      !balancePaymentProofData ||
      balancePaymentSaving
    ) {
      return
    }
    setBalancePaymentSaving(true)
    setBalancePaymentError("")
    try {
      const endpoint = trackedGuestToken
        ? `/guest/orders/${encodeURIComponent(trackedOrder.id)}/balance-payment`
        : `/orders/${encodeURIComponent(trackedOrder.id)}/balance-payment`
      const result = await apiRequest<{ order: Order }>(endpoint, {
        method: "POST",
        body: JSON.stringify({
          paymentProofData: balancePaymentProofData,
          proofName: balancePaymentProofName,
        }),
        ...(trackedGuestToken
          ? { headers: { "X-Guest-Order-Token": trackedGuestToken } }
          : {}),
      })
      updateTrackedOrder(result.order)
      setBalancePaymentProofData("")
      setBalancePaymentProofName("")
    } catch (error) {
      setBalancePaymentError(
        error instanceof Error
          ? error.message
          : "The balance payment proof could not be submitted.",
      )
    } finally {
      setBalancePaymentSaving(false)
    }
  }
  return (
    <main className="page-main tracking-page">
      <SectionTitle
        eyebrow="Your sweets, every step"
        title="Track your order"
        text="Enter your order number to see the latest progress."
      />
      <div className="track-search">
        <label htmlFor="tracking-number">Enter your order/tracking number:</label>
        <input
          id="tracking-number"
          value={order}
          onChange={(e) => {
            setOrder(e.target.value)
            setSearched(false)
            setTrackedOrder(undefined)
            setTrackingError("")
          }}
          placeholder="Enter Order Number (e.g. EATS-0001)"
        />
        <Button onClick={() => void trackOrder()}>
          {trackingLoading ? "Checking..." : "Track order"}
        </Button>
      </div>
      {searched && trackedOrder && (
        <div className="order-card">
          <div className="order-head">
            <div>
              <span>Order number</span>
              <h3>{trackedOrder.id}</h3>
            </div>
            <span
              className={`status-pill ${trackedOrder.status === "CANCELLED" ? "cancelled" : ""}`}
            >
              {trackedOrder.status}
            </span>
          </div>
          {trackedOrder.status === "CANCELLED" ? (
            <div className="cancelled-tracker">
              <Icon name="close" />
              <div>
                <strong>ORDER CANCELLED</strong>
                <span>This order remains available for your records.</span>
              </div>
            </div>
          ) : (
            <div className="progress-track">
              {steps.map((status, index) => (
                <div className={index <= currentStep ? "done" : ""} key={status}>
                  <span>{index + 1}</span>
                  <strong>{status}</strong>
                  <small>
                    {index < currentStep
                      ? "Completed"
                      : index === currentStep
                        ? "Current status"
                        : "Pending"}
                  </small>
                </div>
              ))}
            </div>
          )}
          <div className="order-summary">
            <img
              src={safeProductImage(trackedOrder.items[0]?.image)}
              alt={trackedOrder.items[0]?.name}
            />
            <div>
              <strong>{trackedOrder.items.map((item) => item.name).join(", ")}</strong>
              <span>
                {trackedOrder.items[0]?.size} · {trackedOrder.items[0]?.flavor} · Qty{" "}
                {trackedOrder.items.reduce((sum, item) => sum + item.quantity, 0)}
              </span>
            </div>
            <strong>₱{trackedOrder.total.toLocaleString()}</strong>
          </div>
          <div className="tracking-details">
            <div>
              <span>Customer name</span>
              <strong>{trackedOrder.customerName}</strong>
            </div>
            <div>
              <span>Order date</span>
              <strong>{trackedOrder.date}</strong>
            </div>
            <div>
              <span>Payment</span>
              <strong>{paymentSummaryLabel(trackedOrder)}</strong>
            </div>
            <div>
              <span>Fulfillment</span>
              <strong>
                {trackedOrder.fulfillment} · {trackedOrder.courier || "Not applicable"} ·{" "}
                {trackedOrder.fulfillmentInfo}
              </strong>
            </div>
            <div>
              <span>Customization</span>
              <strong>
                {trackedOrder.items.map((item) => `${item.flavor}, ${item.size}`).join(" · ")}
              </strong>
            </div>
            <div>
              <span>Current status</span>
              <strong>{trackedOrder.status}</strong>
            </div>
            <div>
              <span>Total amount</span>
              <strong>₱{trackedOrder.total.toLocaleString()}</strong>
            </div>
          </div>
          {balanceDue && (
            <section className="balance-payment-panel">
              <div>
                <span>Remaining balance</span>
                <strong>₱{remainingBalance.toLocaleString()}</strong>
                <small>
                  Pay the original order total less the downpayment verified by staff.
                </small>
              </div>
              {balanceQrUrl ? (
                <img
                  src={balanceQrUrl}
                  alt={`${trackedOrder.paymentMethod} balance payment QR code`}
                />
              ) : (
                <p>
                  {paymentSettingsError ||
                    `${trackedOrder.paymentMethod} payment instructions are unavailable.`}
                </p>
              )}
              <label>
                Upload balance payment receipt (JPG or PNG, up to 2 MB)
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    if (!["image/jpeg", "image/png"].includes(file.type)) {
                      setBalancePaymentProofData("")
                      setBalancePaymentProofName("")
                      setBalancePaymentError("Payment proof must be a JPG or PNG image.")
                      event.target.value = ""
                      return
                    }
                    if (file.size > 2 * 1024 * 1024) {
                      setBalancePaymentProofData("")
                      setBalancePaymentProofName("")
                      setBalancePaymentError("Payment proof must be 2 MB or smaller.")
                      event.target.value = ""
                      return
                    }
                    const reader = new FileReader()
                    reader.onload = () => {
                      setBalancePaymentProofData(String(reader.result))
                      setBalancePaymentProofName(file.name)
                      setBalancePaymentError("")
                    }
                    reader.onerror = () => {
                      setBalancePaymentProofData("")
                      setBalancePaymentProofName("")
                      setBalancePaymentError(
                        "Payment proof could not be read. Please choose another image.",
                      )
                    }
                    reader.readAsDataURL(file)
                  }}
                />
              </label>
              {balancePaymentProofData && (
                <div className="payment-proof-preview">
                  <img src={balancePaymentProofData} alt="Balance payment receipt preview" />
                  <span>{balancePaymentProofName}</span>
                </div>
              )}
              {balancePaymentError && (
                <p className="auth-error" role="alert">{balancePaymentError}</p>
              )}
              <Button
                disabled={!balancePaymentProofData || balancePaymentSaving}
                onClick={() => void submitBalancePayment()}
              >
                {balancePaymentSaving ? "Submitting…" : "Submit balance payment"}
              </Button>
            </section>
          )}
          {balanceProofPending && (
            <p className="balance-payment-pending" role="status">
              Your balance payment receipt was submitted and is awaiting staff verification.
            </p>
          )}
          {trackedOrder && (
            <OrderConversation
              order={trackedOrder}
              viewerRole="CUSTOMER"
              guestToken={trackedGuestToken}
              onOrderUpdate={updateTrackedOrder}
            />
          )}
          {eligible && (
            <Button
              className="cancel-order-button"
              variant="secondary"
              onClick={() => requestCancel(trackedOrder.id)}
            >
              Cancel order
            </Button>
          )}
        </div>
      )}
      {searched && !trackingLoading && !trackedOrder && (
        <div className="empty-state">
          <Icon name="search" />
          <h3>Order not found</h3>
          <p>{trackingError || "Check your order number and try again."}</p>
        </div>
      )}
    </main>
  )
}
