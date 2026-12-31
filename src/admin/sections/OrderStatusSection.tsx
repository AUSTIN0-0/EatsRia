import { OrderStatus } from "../../types"
import { orderDateTimeLabel, paymentSummaryLabel, safeProductImage } from "../../utils/helpers"

import type { AdminCtx } from "../useAdminDashboard"

export function OrderStatusSection({ d }: { d: AdminCtx }) {
  const { isAwaitingApproval, orders, persistOrderState, updatingOrderId } = d

  return (
    <section className="order-status-page">
      {orders.map((order) => (
        <article className="order-status-card" key={order.id}>
          <div className="order-status-card-heading">
            <div>
              <span>Order number</span>
              <h2>{order.id}</h2>
            </div>
            <span className="status-pill">{order.status}</span>
            {order.isHistorical && <small>Historical archive · Read-only</small>}
          </div>
          <div className="order-status-details">
            <div>
              <span>Customer</span>
              <strong>{order.customerName}</strong>
              <small>{order.contact}</small>
              <small>{order.email || "Guest order"}</small>
            </div>
            <div>
              <span>Order date</span>
              <strong>{orderDateTimeLabel(order)}</strong>
              <small>
                Preferred: {order.preferredDate || "Not specified"} {order.preferredTime || ""}
              </small>
            </div>
            <div>
              <span>Total amount</span>
              <strong>₱{order.total.toLocaleString()}</strong>
              <small>{paymentSummaryLabel(order)}</small>
            </div>
            <label>
              Current status
              <select
                value={order.status}
                disabled={
                  Boolean(updatingOrderId) || isAwaitingApproval(order) || order.isHistorical
                }
                onChange={(event) => {
                  const status = event.target.value as OrderStatus
                  void persistOrderState(
                    order,
                    { status },
                    `Order ${order.id} status updated to ${status}.`,
                  )
                }}
              >
                {(
                  [
                    "PENDING PAYMENT VERIFICATION",
                    "PENDING ADMIN CONFIRMATION",
                    "ORDER CONFIRMED",
                    "PREPARING",
                    "READY FOR PICKUP / DELIVERY",
                    "OUT FOR DELIVERY",
                    "COMPLETED",
                    "CANCELLED",
                  ] as OrderStatus[]
                ).map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="order-status-products">
            {order.items.map((item, index) => (
              <div key={`${item.id}-${index}`}>
                <img src={safeProductImage(item.image)} alt="" />
                <span>
                  <strong>{item.name}</strong>
                  <small>
                    {item.quantity} × ₱{item.price.toLocaleString()} · {item.flavor} · {item.size}
                  </small>
                </span>
                <strong>₱{(item.price * item.quantity).toLocaleString()}</strong>
              </div>
            ))}
          </div>
          <div className="order-status-fulfillment">
            <span>
              <strong>{order.fulfillment}</strong>
              <small>{order.fulfillmentInfo || order.address}</small>
            </span>
            {order.notes && (
              <span>
                <strong>Order notes</strong>
                <small>{order.notes}</small>
              </span>
            )}
          </div>
        </article>
      ))}
      {orders.length === 0 && (
        <div className="admin-panel admin-empty-copy">No orders are available.</div>
      )}
    </section>
  )
}
