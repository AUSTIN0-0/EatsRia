import { orderDateTimeLabel, safeProductImage } from "../../utils/helpers"
import { Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function CustomerDetailModal({ d }: { d: AdminCtx }) {
  const {
    navigateAdmin,
    orders,
    selectedCustomer,
    setOrderDraft,
    setSelectedCustomer,
    setSelectedOrderId,
  } = d

  return (
    <>
      {selectedCustomer && (
        <div className="overlay">
          <section className="customer-detail-modal">
            <button
              className="modal-close"
              onClick={() => setSelectedCustomer(null)}
              aria-label="Close customer details"
            >
              <Icon name="close" />
            </button>
            <div className="customer-detail-heading">
              <div className="customer-detail-avatar">
                {selectedCustomer.photo ? (
                  <img src={safeProductImage(selectedCustomer.photo)} alt="" />
                ) : (
                  selectedCustomer.fullName
                    .split(/\s+/)
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()
                )}
              </div>
              <div>
                <span className="eyebrow">Customer profile</span>
                <h2>{selectedCustomer.fullName}</h2>
                <p>
                  {selectedCustomer.email} · {selectedCustomer.contact || "No contact number"}
                </p>
              </div>
            </div>
            <h3>Order History</h3>
            <div className="customer-order-history">
              {orders
                .filter(
                  (order) =>
                    (order.email || "").toLowerCase() ===
                    (selectedCustomer.email || "").toLowerCase(),
                )
                .map((order) => (
                  <button
                    key={order.id}
                    onClick={() => {
                      setSelectedOrderId(order.id)
                      setOrderDraft(order)
                      navigateAdmin("Orders")
                      setSelectedCustomer(null)
                    }}
                  >
                    <span>
                      <strong>{order.id}</strong>
                      <small>
                        {orderDateTimeLabel(order)} · {order.status}
                      </small>
                    </span>
                    <strong>₱{order.total.toLocaleString()}</strong>
                  </button>
                ))}
              {!orders.some(
                (order) =>
                  (order.email || "").toLowerCase() ===
                  (selectedCustomer.email || "").toLowerCase(),
              ) && <p className="admin-empty-copy">No orders recorded for this customer.</p>}
            </div>
          </section>
        </div>
      )}
    </>
  )
}
