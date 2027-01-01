import { useState } from "react"

import { OrderConversation } from "../../components/OrderConversation"
import type { Order } from "../../types"
import { RefundSupportPanel } from "./RefundSupportPanel"
import type { AdminCtx } from "../useAdminDashboard"

type SupportFilter = "ALL" | "REFUNDS"

export function PaymentSupportSection({ d }: { d: AdminCtx }) {
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<SupportFilter>("ALL")
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)

  const customerOrders = d.orders
    .filter((order) => Boolean(order.userId) && !order.isHistorical)
    .sort(
      (a, b) =>
        Number(b.refundRequest?.status === "PENDING") -
        Number(a.refundRequest?.status === "PENDING"),
    )
  const refundOrders = customerOrders.filter((order) => Boolean(order.refundRequest))
  const visibleOrders = (filter === "REFUNDS" ? refundOrders : customerOrders).filter((order) =>
    `${order.id} ${order.customerName} ${order.email}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  )
  const selectedOrder =
    visibleOrders.find((order) => order.id === selectedOrderId) ?? visibleOrders[0] ?? null

  const updateOrder = (order: Order) => {
    d.setOrders((current) =>
      current.map((entry) => (entry.id === order.id ? order : entry)),
    )
    if (d.selectedOrderId === order.id) d.setOrderDraft(order)
  }

  return (
    <section className="payment-support-section">
      <div className="admin-panel payment-support-intro">
        <div>
          <h2>Customer payment support</h2>
          <p>Review customer conversations and manage refund requests with the existing approval workflow.</p>
        </div>
        <span className="payment-support-pending-count">
          {customerOrders.filter((order) => order.refundRequest?.status === "PENDING").length}{" "}
          awaiting review
        </span>
      </div>

      <div className="payment-support-layout">
        <aside className="admin-panel payment-support-queue" aria-label="Customer support orders">
          <div className="payment-support-filters" role="group" aria-label="Filter support orders">
            <button
              type="button"
              className={filter === "ALL" ? "active" : ""}
              aria-pressed={filter === "ALL"}
              onClick={() => setFilter("ALL")}
            >
              Customer orders <span>{customerOrders.length}</span>
            </button>
            <button
              type="button"
              className={filter === "REFUNDS" ? "active" : ""}
              aria-pressed={filter === "REFUNDS"}
              onClick={() => setFilter("REFUNDS")}
            >
              Refunds <span>{refundOrders.length}</span>
            </button>
          </div>
          <label className="payment-support-search">
            <span>Search by customer or order</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, email, or order number"
            />
          </label>
          <div className="payment-support-order-list">
            {visibleOrders.length ? (
              visibleOrders.map((order) => (
                <button
                  type="button"
                  key={order.id}
                  className={`payment-support-order${selectedOrder?.id === order.id ? " active" : ""}`}
                  aria-pressed={selectedOrder?.id === order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                >
                  <span className="payment-support-order-top">
                    <strong>#{order.id}</strong>
                    <span>₱{Number(order.total || 0).toLocaleString()}</span>
                  </span>
                  <span className="payment-support-customer">{order.customerName}</span>
                  <span className="payment-support-order-bottom">
                    <span>{order.status}</span>
                    {order.refundRequest && (
                      <span className={`payment-support-refund ${order.refundRequest.status.toLowerCase()}`}>
                        Refund {order.refundRequest.status.toLowerCase()}
                      </span>
                    )}
                  </span>
                </button>
              ))
            ) : (
              <p className="payment-support-empty">
                {filter === "REFUNDS"
                  ? "No account-linked refund requests match this search."
                  : "No account-linked customer orders match this search."}
              </p>
            )}
          </div>
        </aside>

        {selectedOrder ? (
          <div className="payment-support-detail">
            <div className="admin-panel payment-support-order-heading">
              <div>
                <span>ORDER #{selectedOrder.id}</span>
                <h2>{selectedOrder.customerName}</h2>
                <p>{selectedOrder.email}</p>
              </div>
              <span className="payment-support-order-status">{selectedOrder.status}</span>
            </div>
            <OrderConversation
              key={selectedOrder.id}
              order={selectedOrder}
              viewerRole="ADMIN"
              onOrderUpdate={updateOrder}
            />
            <RefundSupportPanel
              key={`refund-${selectedOrder.id}`}
              order={selectedOrder}
              viewerRole="ADMIN"
              onOrderUpdate={updateOrder}
            />
          </div>
        ) : (
          <div className="admin-panel payment-support-no-selection">
            <h2>Select an order</h2>
            <p>Choose a customer order to open its message history and payment or refund details.</p>
          </div>
        )}
      </div>
    </section>
  )
}
