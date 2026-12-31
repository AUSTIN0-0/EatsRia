import { useState } from "react"
import { Order, OrderStatus } from "../types"
import { Button, Icon, SectionTitle } from "../components/ui"
import { paymentSummaryLabel, safeProductImage } from "../utils/helpers"
import { apiRequest } from "../lib/backend"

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
  const [trackingError, setTrackingError] = useState("")
  const [trackingLoading, setTrackingLoading] = useState(false)
  const trackOrder = async () => {
    if (trackingLoading || !order.trim()) return
    const orderId = order.trim().toUpperCase()
    setSearched(true)
    setTrackedOrder(undefined)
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
    "COMPLETED",
  ]
  const currentStep = trackedOrder ? steps.indexOf(trackedOrder.status) : -1
  const eligible =
    trackedOrder &&
    !trackedOrder.isHistorical &&
    !trackedOrder.isGuest &&
    ["ORDER CONFIRMED", "PREPARING"].includes(trackedOrder.status)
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
