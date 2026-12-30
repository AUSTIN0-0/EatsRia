import { useState } from "react"
import { Order, OrderStatus, PaymentStatus } from "../../types"
import { orderDateTimeLabel, safeProductImage, sanitizeContact } from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"
import { apiRequest } from "../../lib/backend"

import type { AdminCtx } from "../useAdminDashboard"

export function OrdersSection({ d }: { d: AdminCtx }) {
  const [referenceUrls, setReferenceUrls] = useState<Record<string, string>>({})
  const [referenceImageError, setReferenceImageError] = useState("")
  const {
    adminOrderError,
    completeOrder,
    completingOrderId,
    confirmPendingOrder,
    filteredOrders,
    isAwaitingApproval,
    orderFilter,
    orderSearch,
    persistOrderState,
    saveOrderEdits,
    selectedOrder,
    selectedOrderId,
    setAddOrderOpen,
    setAdminOrderError,
    setDeleteOrderTarget,
    setOrderDraft,
    setOrderFilter,
    setOrderSearch,
    setSelectedOrderId,
    setVerifiedDepositInput,
    updateOrder,
    updatingOrderId,
    verifiedDepositInput,
    viewPaymentReceipt,
  } = d

  return (
    <div className="admin-management-layout">
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-order-search">
            <Icon name="search" />
            <input
              aria-label="Search orders"
              value={orderSearch}
              onChange={(event) => setOrderSearch(event.target.value)}
              placeholder="Search orders"
            />
          </label>
          <select value={orderFilter} onChange={(event) => setOrderFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            {(
              [
                "PENDING PAYMENT VERIFICATION",
                "PENDING ADMIN CONFIRMATION",
                "ORDER CONFIRMED",
                "PREPARING",
                "READY FOR PICKUP / DELIVERY",
                "COMPLETED",
                "CANCELLED",
              ] as OrderStatus[]
            ).map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
          <Button onClick={() => setAddOrderOpen(true)}>Create Order</Button>
        </div>
        <div className="admin-order-table management-table">
          <div className="admin-order-row admin-order-head">
            <span>Order</span>
            <span>Customer</span>
            <span>Order Date &amp; Time</span>
            <span>Product</span>
            <span>Status</span>
            <span>Total</span>
          </div>
          {filteredOrders.map((order) => (
            <button
              className={`admin-order-row ${selectedOrderId === order.id ? "selected" : ""}`}
              key={order.id}
              onClick={() => {
                setSelectedOrderId(order.id)
                setOrderDraft(order)
                setVerifiedDepositInput("")
                setAdminOrderError("")
              }}
            >
              <span>{order.id}</span>
              <span>{order.customerName}</span>
              <span>{orderDateTimeLabel(order)}</span>
              <span>{order.items.map((item) => item.name).join(", ")}</span>
              <span>{order.status}</span>
              <span>₱{order.total.toLocaleString()}</span>
            </button>
          ))}
        </div>
        {filteredOrders.length === 0 && <p className="admin-empty-copy">No matching orders yet.</p>}
      </section>
      {selectedOrder && (
        <section className="admin-panel order-editor">
          <div className="admin-panel-heading">
            <div>
              <span>Order details</span>
              <h2>{selectedOrder.id}</h2>
            </div>
            <span className="status-pill">{selectedOrder.status}</span>
            {selectedOrder.isHistorical && <small>Historical archive · Read-only</small>}
          </div>
          <div className="admin-order-created-at">
            <span>Order Date &amp; Time</span>
            <strong>{orderDateTimeLabel(selectedOrder)}</strong>
            <small>Asia/Manila</small>
          </div>
          <div className="admin-editor-grid">
            <label>
              Customer
              <input
                value={selectedOrder.customerName}
                maxLength={120}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    customerName: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Contact
              <input
                inputMode="numeric"
                maxLength={11}
                value={selectedOrder.contact}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    contact: sanitizeContact(event.target.value),
                  })
                }
              />
            </label>
            <label>
              Order status
              <select
                value={selectedOrder.status}
                disabled={
                  Boolean(updatingOrderId) ||
                  selectedOrder.isHistorical ||
                  isAwaitingApproval(selectedOrder)
                }
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    status: event.target.value as OrderStatus,
                  })
                }
              >
                {(
                  [
                    "PENDING PAYMENT VERIFICATION",
                    "PENDING ADMIN CONFIRMATION",
                    "ORDER CONFIRMED",
                    "PREPARING",
                    "READY FOR PICKUP / DELIVERY",
                    "COMPLETED",
                    "CANCELLED",
                  ] as OrderStatus[]
                ).map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
            <label>
              Payment method
              <select
                value={selectedOrder.paymentMethod}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    paymentMethod: event.target.value as Order["paymentMethod"],
                  })
                }
              >
                {(["GCash", "Metrobank", "Maribank", "COD/COP"] as const).map((method) => (
                  <option key={method}>{method}</option>
                ))}
              </select>
            </label>
            <label>
              Payment status
              <select
                value={selectedOrder.paymentStatus}
                disabled={
                  Boolean(updatingOrderId) ||
                  selectedOrder.isHistorical ||
                  isAwaitingApproval(selectedOrder)
                }
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    paymentStatus: event.target.value as PaymentStatus,
                  })
                }
              >
                {(
                  [
                    "PENDING",
                    "FOR VERIFICATION",
                    "DOWNPAYMENT VERIFIED",
                    "PAID",
                    "FAILED",
                    "REFUNDED",
                    "COD/COP",
                  ] as PaymentStatus[]
                ).map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
            <label>
              Total amount (read-only)
              <input type="number" value={selectedOrder.total} readOnly />
            </label>
            <label>
              Fulfillment
              <select
                value={selectedOrder.fulfillment}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    fulfillment: event.target.value as Order["fulfillment"],
                  })
                }
              >
                <option>Delivery</option>
                <option>Personal Pickup</option>
              </select>
            </label>
            <label>
              Courier
              <select
                value={selectedOrder.courier || "Not applicable"}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    courier: event.target.value as Order["courier"],
                  })
                }
              >
                {(
                  [
                    "Grab",
                    "inDrive",
                    "Lalamove",
                    "JoyRide",
                    "EATS Ria Delivery",
                    "Not applicable",
                  ] as const
                ).map((courier) => (
                  <option key={courier}>{courier}</option>
                ))}
              </select>
            </label>
            <label className="full">
              Delivery / pickup information
              <input
                value={selectedOrder.fulfillmentInfo}
                maxLength={500}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    fulfillmentInfo: event.target.value,
                  })
                }
              />
            </label>
            <label className="full">
              Admin notes
              <textarea
                rows={3}
                value={selectedOrder.notes}
                maxLength={2000}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    notes: event.target.value,
                  })
                }
              />
            </label>
          </div>
          {!selectedOrder.isHistorical && isAwaitingApproval(selectedOrder) && (
            <div className="admin-payment-proof">
              <strong>Payment verification required</strong>
              {selectedOrder.paymentMethod === "COD/COP" ? (
                <p>No downpayment required. Review order details, then approve.</p>
              ) : (
                <label>
                  Verified downpayment amount (₱)
                  <input
                    type="number"
                    min={Math.ceil(selectedOrder.total * 10) / 100}
                    max={selectedOrder.total}
                    step="0.01"
                    value={verifiedDepositInput}
                    onChange={(event) => setVerifiedDepositInput(event.target.value)}
                    placeholder={`Required minimum ₱${(Math.ceil(selectedOrder.total * 10) / 100).toLocaleString()}`}
                    disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                  />
                  <small>
                    Only enter an amount you actually verified received. A proof file must exist.
                  </small>
                </label>
              )}
              <Button
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                onClick={() => void confirmPendingOrder(selectedOrder)}
              >
                {selectedOrder.paymentMethod === "COD/COP"
                  ? "Approve COD/COP order"
                  : "Verify downpayment & confirm order"}
              </Button>
            </div>
          )}
          {selectedOrder.approvedAt && (
            <p>
              Approved · Verified downpayment: ₱
              {(selectedOrder.verifiedDownpayment || 0).toLocaleString()}
              {" · "}Remaining balance: ₱
              {(selectedOrder.remainingBalance ?? selectedOrder.total).toLocaleString()}
            </p>
          )}
          <div className="admin-payment-proof">
            <strong>Payment Receipt</strong>
            {!selectedOrder.isHistorical && selectedOrder.paymentProofPath ? (
              <Button variant="secondary" onClick={() => void viewPaymentReceipt(selectedOrder)}>
                View Payment Receipt
              </Button>
            ) : (
              <span>
                {selectedOrder.isHistorical
                  ? "Archived proof access not yet enabled."
                  : "No payment receipt uploaded."}
              </span>
            )}
          </div>
          <div className="admin-item-editor">
            {selectedOrder.items.map((item, index) => {
              const referenceKey = `${selectedOrder.id}:${index + 1}`
              const referenceUrl = referenceUrls[referenceKey]
              const referenceUserId = selectedOrder.userId
              return (
                <div key={`${item.id}-${index}`}>
                  <img src={safeProductImage(item.image)} alt={item.name} />
                  <span>
                    <strong>{item.name}</strong>
                    <small>
                      {item.flavor} · {item.size}
                    </small>
                  </span>
                  <label>
                    Qty (read-only)
                    <input type="number" min="1" value={item.quantity} readOnly />
                  </label>
                  {item.referenceImagePath && referenceUserId && (
                    <div className="admin-payment-proof">
                      <strong>Customer reference image</strong>
                      {referenceUrl && (
                        <a href={referenceUrl} target="_blank" rel="noreferrer">
                          Open reference image
                        </a>
                      )}
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setReferenceImageError("")
                          void apiRequest<{ url: string }>(
                            `/admin/orders/${encodeURIComponent(referenceUserId)}/${encodeURIComponent(selectedOrder.id)}/reference-image/${index + 1}`,
                          ).then(({ url }) => {
                            setReferenceUrls((current) => ({ ...current, [referenceKey]: url }))
                          }).catch((error: unknown) => {
                            setReferenceImageError(
                              error instanceof Error ? error.message : "The reference image could not be opened.",
                            )
                          })
                        }}
                      >
                        {referenceUrl ? "Refresh secure link" : "View reference image"}
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {referenceImageError && <p className="admin-form-error">{referenceImageError}</p>}
          {adminOrderError && <p className="admin-form-error">{adminOrderError}</p>}
          <div className="admin-editor-actions">
            <Button
              disabled={updatingOrderId === selectedOrder.id || selectedOrder.isHistorical}
              onClick={() => void saveOrderEdits(selectedOrder)}
            >
              {updatingOrderId === selectedOrder.id ? "Saving…" : "Save changes"}
            </Button>
            <Button
              disabled={
                Boolean(updatingOrderId) ||
                completingOrderId === selectedOrder.id ||
                selectedOrder.isHistorical
              }
              onClick={() => void completeOrder(selectedOrder)}
            >
              {completingOrderId === selectedOrder.id ? "Saving…" : "Mark completed"}
            </Button>
            <Button
              variant="secondary"
              disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
              onClick={() =>
                void persistOrderState(
                  selectedOrder,
                  { status: "CANCELLED" },
                  `Order ${selectedOrder.id} was cancelled.`,
                )
              }
            >
              Cancel order
            </Button>
            <Button
              variant="ghost"
              disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
              onClick={() => {
                setAdminOrderError("")
                setDeleteOrderTarget(selectedOrder.id)
              }}
            >
              Delete
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
