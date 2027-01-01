import { useEffect, useRef, useState } from "react"
import { OnlinePaymentMethod, Order, OrderStatus } from "../types"
import { Button, Icon, SectionTitle } from "../components/ui"
import {
  paymentMethodLabel,
  paymentSummaryLabel,
  safeProductImage,
} from "../utils/helpers"
import { apiRequest } from "../lib/backend"
import { paymentQrPublicUrl } from "../lib/paymentQr"
import { OrderConversation } from "../components/OrderConversation"

const BALANCE_PAYMENT_METHODS: OnlinePaymentMethod[] = ["GCash", "Metrobank", "Maribank"]

const isOnlinePaymentMethod = (method: unknown): method is OnlinePaymentMethod =>
  BALANCE_PAYMENT_METHODS.some((availableMethod) => availableMethod === method)

export function TrackingPage({
  orders,
  activeOrderId,
  customerAuthenticated,
  requestCancel,
  onActiveOrderHandled,
}: {
  orders: Order[]
  activeOrderId: string | null
  customerAuthenticated: boolean
  requestCancel: (id: string) => void
  onActiveOrderHandled: () => void
}) {
  const [order, setOrder] = useState(activeOrderId || "")
  const [searched, setSearched] = useState(false)
  const [trackedOrder, setTrackedOrder] = useState<Order>()
  const [trackedGuestToken, setTrackedGuestToken] = useState("")
  const [trackingError, setTrackingError] = useState("")
  const [trackingLoading, setTrackingLoading] = useState(false)
  const [businessSettings, setBusinessSettings] = useState<Record<string, string | boolean>>({})
  const [paymentSettingsError, setPaymentSettingsError] = useState("")
  const [balancePaymentMethod, setBalancePaymentMethod] = useState<OnlinePaymentMethod>("GCash")
  const [balancePaymentProofData, setBalancePaymentProofData] = useState("")
  const [balancePaymentProofName, setBalancePaymentProofName] = useState("")
  const [balancePaymentError, setBalancePaymentError] = useState("")
  const [balancePaymentSaving, setBalancePaymentSaving] = useState(false)
  const balancePaymentFileRef = useRef<HTMLInputElement>(null)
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
  const trackOrder = async (selectedOrderId = order) => {
    if (trackingLoading || !selectedOrderId.trim()) return
    const orderId = selectedOrderId.trim().toUpperCase()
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
        showTrackedOrder(result.order)
        setTrackedGuestToken(guestToken)
      } else {
        const localOrder = orders.find(
          (item) => item.id.toUpperCase() === orderId && !item.isGuest,
        )
        if (localOrder) showTrackedOrder(localOrder)
      }
    } catch (error) {
      setTrackingError(
        error instanceof Error ? error.message : "Order tracking is temporarily unavailable.",
      )
    } finally {
      setTrackingLoading(false)
    }
  }
  const showTrackedOrder = (nextOrder: Order) => {
    setTrackedOrder(nextOrder)
    const preferredMethod = nextOrder.balancePaymentMethod || nextOrder.paymentMethod
    setBalancePaymentMethod(
      isOnlinePaymentMethod(preferredMethod) ? preferredMethod : "GCash",
    )
  }
  useEffect(() => {
    if (!activeOrderId || !orders.some((item) => item.id === activeOrderId)) return
    setOrder(activeOrderId)
    void trackOrder(activeOrderId)
    onActiveOrderHandled()
  }, [activeOrderId])
  const selectOrder = (selectedOrderId: string) => {
    setOrder(selectedOrderId)
    setSearched(false)
    setTrackedOrder(undefined)
    setTrackingError("")
    if (selectedOrderId) void trackOrder(selectedOrderId)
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
  const codCashDue =
    trackedOrder?.paymentMethod === "COD/COP" &&
    trackedOrder.paymentStatus === "COD/COP" &&
    ![
      "PENDING PAYMENT VERIFICATION",
      "PENDING ADMIN CONFIRMATION",
      "CANCELLED",
    ].includes(trackedOrder.status) &&
    remainingBalance > 0
  const balanceProofPending =
    trackedOrder?.balancePaymentStatus === "FOR VERIFICATION"
  const qrPathKey =
    balancePaymentMethod === "GCash"
      ? "gcashQrPath"
      : balancePaymentMethod === "Metrobank"
        ? "metrobankQrPath"
        : balancePaymentMethod === "Maribank"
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
  const selectBalancePaymentMethod = (method: OnlinePaymentMethod) => {
    if (method === balancePaymentMethod) return
    const proofWasSelected = Boolean(balancePaymentProofData)
    setBalancePaymentMethod(method)
    setBalancePaymentProofData("")
    setBalancePaymentProofName("")
    setBalancePaymentError(
      proofWasSelected
        ? "Payment method changed. Upload a new receipt for the selected method."
        : "",
    )
    if (balancePaymentFileRef.current) balancePaymentFileRef.current.value = ""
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
          balancePaymentMethod,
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
        text={
          customerAuthenticated
            ? "Choose one of your orders to see its latest progress and messages."
            : "Enter your order number to see the latest progress."
        }
      />
      <div className="track-search">
        {customerAuthenticated ? (
          orders.length ? (
            <>
              <label htmlFor="tracking-order-select">Select an order:</label>
              <select
                id="tracking-order-select"
                className="track-order-select"
                value={order}
                onChange={(event) => selectOrder(event.target.value)}
              >
                <option value="">Choose an order</option>
                {orders.map((availableOrder) => (
                  <option key={availableOrder.id} value={availableOrder.id}>
                    {availableOrder.id} · {availableOrder.status} · ₱
                    {availableOrder.total.toLocaleString()}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <p className="tracking-no-orders">No orders are available to track yet.</p>
          )
        ) : (
          <>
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
          </>
        )}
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
          {codCashDue && trackedOrder && (
            <section className="balance-payment-panel cod-cash-balance-panel" role="status">
              <div>
                <span>
                  Cash due {trackedOrder.fulfillment === "Delivery" ? "on delivery" : "at pickup"}
                </span>
                <strong>₱{remainingBalance.toLocaleString()}</strong>
                <small>
                  Pay the remaining amount in cash when your order is handed over.
                </small>
              </div>
              <p>No GCash, Metrobank, Maribank transfer, or receipt upload is needed for COD/COP. Staff will confirm after receiving the cash.</p>
            </section>
          )}
          {balanceDue && (
            <section className="balance-payment-panel">
              <div className="balance-payment-summary">
                <span>Remaining online balance</span>
                <strong>₱{remainingBalance.toLocaleString()}</strong>
                <small>
                  Choose how to pay this balance. Pay only the amount shown below.
                </small>
              </div>
              <div
                className="payment-method-options balance-payment-method-options"
                role="group"
                aria-label="Payment method for remaining balance"
              >
                {BALANCE_PAYMENT_METHODS.map((method) => (
                  <label
                    key={method}
                    className={balancePaymentMethod === method ? "is-selected" : undefined}
                  >
                    <input
                      type="radio"
                      name="balancePaymentMethod"
                      value={method}
                      checked={balancePaymentMethod === method}
                      onChange={() => selectBalancePaymentMethod(method)}
                    />
                    <span>
                      <strong>{paymentMethodLabel(method)}</strong>
                      <small>Pay remaining balance</small>
                    </span>
                  </label>
                ))}
              </div>
              <div className="payment-qr-panel">
                <span>QR Ph · {paymentMethodLabel(balancePaymentMethod)}</span>
                {balanceQrUrl ? (
                  <img
                    src={balanceQrUrl}
                    alt={`${paymentMethodLabel(balancePaymentMethod)} balance payment QR code`}
                  />
                ) : (
                  <p>
                    {paymentSettingsError ||
                      `No QR code is available for ${paymentMethodLabel(balancePaymentMethod)}. Choose another method or contact EATS Ria.`}
                  </p>
                )}
              </div>
              <div className="balance-payment-upload-control">
                <strong>Upload balance payment receipt</strong>
                <small>JPG or PNG · up to 2 MB</small>
                <Button
                  variant="secondary"
                  className="balance-payment-file-button"
                  disabled={balancePaymentSaving}
                  onClick={() => balancePaymentFileRef.current?.click()}
                >
                  <Icon name="upload" />
                  {balancePaymentProofName ? "Choose a different receipt" : "Choose receipt image"}
                </Button>
                <input
                  ref={balancePaymentFileRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  aria-label="Choose balance payment receipt image"
                  hidden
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
                <span className="balance-payment-file-status" role="status">
                  {balancePaymentProofName
                    ? `Selected: ${balancePaymentProofName}`
                    : "No receipt selected"}
                </span>
              </div>
              {balancePaymentProofData && (
                <div className="payment-proof-preview">
                  <img src={balancePaymentProofData} alt="Balance payment receipt preview" />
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
            <section className="balance-payment-submitted" role="status" aria-live="polite">
              <div className="balance-payment-submitted-heading">
                <Icon name="upload" />
                <div>
                  <strong>Balance receipt submitted</strong>
                  <span>Awaiting Staff verification</span>
                </div>
              </div>
              <div className="balance-payment-submitted-summary">
                <div>
                  <span>Amount submitted</span>
                  <strong>
                    ₱
                    {Number(
                      trackedOrder?.balancePaymentAmount ||
                        trackedOrder?.remainingBalance ||
                        0,
                    ).toLocaleString()}
                  </strong>
                </div>
                <div>
                  <span>Payment method</span>
                  <strong>
                    {paymentMethodLabel(
                      trackedOrder?.balancePaymentMethod ||
                        trackedOrder?.paymentMethod ||
                        "GCash",
                    )}
                  </strong>
                </div>
              </div>
              <p>
                Staff will review your receipt. Your balance remains due until the payment is
                verified.
              </p>
              {trackedOrder?.balancePaymentProofName && (
                <small>Receipt: {trackedOrder.balancePaymentProofName}</small>
              )}
            </section>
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
