import { useEffect, useState } from "react"
import { Order, OrderStatus, PaymentStatus } from "../../types"
import { orderDateTimeLabel, safeProductImage, sanitizeContact } from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"
import { apiRequest } from "../../lib/backend"
import { OrderConversation } from "../../components/OrderConversation"

import type { AdminCtx } from "../useAdminDashboard"

export function OrdersSection({ d }: { d: AdminCtx }) {
  const [referenceUrls, setReferenceUrls] = useState<Record<string, string>>({})
  const [referenceImageError, setReferenceImageError] = useState("")
  const [paymentProofUrls, setPaymentProofUrls] = useState<Record<string, string>>({})
  const [paymentProofErrors, setPaymentProofErrors] = useState<Record<string, string>>({})
  const [refundReason, setRefundReason] = useState("")
  const [refundError, setRefundError] = useState("")
  const [refundSaving, setRefundSaving] = useState(false)
  const [balanceVerifying, setBalanceVerifying] = useState(false)
  const {
    adminOrderError,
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
    setOrders,
    setSelectedOrderId,
    setVerifiedDepositInput,
    updateOrder,
    updatingOrderId,
    verifiedDepositInput,
    workspaceRole,
  } = d
  const isStaff = workspaceRole === "STAFF"

  useEffect(() => {
    const order = selectedOrder
    let active = true
    if (!order?.userId || order.isHistorical) {
      setPaymentProofUrls({})
      setPaymentProofErrors({})
      return
    }
    const proofs = [
      {
        key: "downpayment",
        path: order.paymentProofPath,
        endpoint: `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}/payment-proof`,
      },
      {
        key: "balance",
        path: order.balancePaymentProofPath,
        endpoint: `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}/balance-payment-proof`,
      },
    ].filter((proof) => proof.path)
    const loadProofs = async () => {
      const results = await Promise.all(proofs.map(async (proof) => {
        try {
          const result = await apiRequest<{ paymentProofUrl: string }>(proof.endpoint)
          return [proof.key, result.paymentProofUrl, ""] as const
        } catch (error) {
          return [
            proof.key,
            "",
            error instanceof Error ? error.message : "Receipt could not be opened.",
          ] as const
        }
      }))
      if (!active) return
      setPaymentProofUrls(Object.fromEntries(results.map(([key, url]) => [key, url])))
      setPaymentProofErrors(Object.fromEntries(results.map(([key, , error]) => [key, error])))
    }
    setPaymentProofUrls({})
    setPaymentProofErrors({})
    void loadProofs()
    const refresh = window.setInterval(() => void loadProofs(), 4 * 60 * 1000)
    return () => {
      active = false
      window.clearInterval(refresh)
    }
  }, [
    selectedOrder?.id,
    selectedOrder?.userId,
    selectedOrder?.paymentProofPath,
    selectedOrder?.balancePaymentProofPath,
    selectedOrder?.isHistorical,
  ])

  const updateSelectedOrder = (order: Order) => {
    setOrders((current) => current.map((entry) => entry.id === order.id ? order : entry))
    setOrderDraft(order)
  }
  const orderEndpoint = selectedOrder?.userId
    ? `/admin/orders/${encodeURIComponent(selectedOrder.userId)}/${encodeURIComponent(selectedOrder.id)}`
    : ""
  const statusAction = selectedOrder?.status === "ORDER CONFIRMED"
    ? { status: "PREPARING" as const, label: "Preparing" }
    : selectedOrder?.status === "PREPARING"
      ? {
          status: "READY FOR PICKUP / DELIVERY" as const,
          label: selectedOrder.fulfillment === "Personal Pickup"
            ? "Ready for pickup"
            : "Ready for delivery",
        }
      : selectedOrder?.status === "READY FOR PICKUP / DELIVERY" &&
          selectedOrder.fulfillment === "Delivery"
        ? { status: "OUT FOR DELIVERY" as const, label: "For delivery" }
        : selectedOrder?.status === "READY FOR PICKUP / DELIVERY" ||
            selectedOrder?.status === "OUT FOR DELIVERY"
          ? { status: "COMPLETED" as const, label: "Completed" }
          : null
  const statusActionBlockedByPayment =
    statusAction !== null &&
    ["OUT FOR DELIVERY", "COMPLETED"].includes(statusAction.status) &&
    selectedOrder?.paymentMethod !== "COD/COP" &&
    selectedOrder?.paymentStatus !== "PAID"
  const verifiedRefundAmount = selectedOrder
    ? Math.min(
        Number(selectedOrder.total || 0),
        Number(selectedOrder.verifiedDownpayment || 0) +
          Number(selectedOrder.verifiedBalancePayment || 0) ||
          (selectedOrder.paymentStatus === "PAID" ? Number(selectedOrder.total) : 0),
      )
    : 0
  const displayedRemainingBalance = selectedOrder
    ? selectedOrder.remainingBalance ??
      (selectedOrder.paymentStatus === "PAID"
        ? 0
        : Number(selectedOrder.verifiedDownpayment || 0) > 0
          ? Math.max(
              0,
              Number(selectedOrder.total || 0) -
                Number(selectedOrder.verifiedDownpayment || 0),
            )
          : null)
    : null
  const canCancelOrder = selectedOrder
    ? [
        "PENDING PAYMENT VERIFICATION",
        "PENDING ADMIN CONFIRMATION",
        "ORDER CONFIRMED",
        "PREPARING",
        "READY FOR PICKUP / DELIVERY",
      ].includes(selectedOrder.status)
    : false
  const requestRefund = async () => {
    if (!selectedOrder || !orderEndpoint || !refundReason.trim() || refundSaving) return
    setRefundSaving(true)
    setRefundError("")
    try {
      const result = await apiRequest<{ order: Order }>(`${orderEndpoint}/refund-request`, {
        method: "POST",
        body: JSON.stringify({ reason: refundReason.trim() }),
      })
      updateSelectedOrder(result.order)
      setRefundReason("")
    } catch (error) {
      setRefundError(error instanceof Error ? error.message : "Refund request could not be sent.")
    } finally {
      setRefundSaving(false)
    }
  }
  const decideRefund = async (decision: "APPROVE" | "REJECT") => {
    if (!selectedOrder || !orderEndpoint || refundSaving) return
    setRefundSaving(true)
    setRefundError("")
    try {
      const result = await apiRequest<{ order: Order }>(`${orderEndpoint}/refund-decision`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          ...(decision === "REJECT" ? { reason: refundReason.trim() } : {}),
        }),
      })
      updateSelectedOrder(result.order)
      setRefundReason("")
    } catch (error) {
      setRefundError(error instanceof Error ? error.message : "Refund decision could not be saved.")
    } finally {
      setRefundSaving(false)
    }
  }
  const markRefundSent = async () => {
    if (!selectedOrder || !orderEndpoint || refundSaving) return
    setRefundSaving(true)
    setRefundError("")
    try {
      const result = await apiRequest<{ order: Order }>(`${orderEndpoint}/refund-sent`, {
        method: "POST",
      })
      updateSelectedOrder(result.order)
    } catch (error) {
      setRefundError(error instanceof Error ? error.message : "Refund could not be marked sent.")
    } finally {
      setRefundSaving(false)
    }
  }
  const verifyBalancePayment = async () => {
    if (!selectedOrder || !orderEndpoint || updatingOrderId || balanceVerifying) return
    setBalanceVerifying(true)
    setAdminOrderError("")
    try {
      const result = await apiRequest<{ order: Order }>(
        `${orderEndpoint}/verify-balance-payment`,
        { method: "POST" },
      )
      updateSelectedOrder(result.order)
    } catch (error) {
      setAdminOrderError(
        error instanceof Error ? error.message : "Balance payment verification failed.",
      )
    } finally {
      setBalanceVerifying(false)
    }
  }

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
            {workspaceRole === "ADMIN" && (
              <option value="REFUND_REQUESTED">Refund approvals</option>
            )}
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
              <span>
                {order.refundRequest?.status === "PENDING"
                  ? "REFUND REQUESTED"
                  : order.status}
              </span>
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
              Customer name
              <input
                value={selectedOrder.customerName}
                maxLength={120}
                disabled={Boolean(updatingOrderId) || selectedOrder.isHistorical}
                readOnly={isStaff}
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
                readOnly={isStaff}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    contact: sanitizeContact(event.target.value),
                  })
                }
              />
            </label>
            <label>
              Order status
              <strong className="order-status-value">{selectedOrder.status}</strong>
            </label>
            <label>
              Payment method
              <select
                value={selectedOrder.paymentMethod}
                disabled={
                  isStaff ||
                  Boolean(updatingOrderId) ||
                  selectedOrder.isHistorical
                }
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
              {isStaff ||
              ["DOWNPAYMENT VERIFIED", "PAID", "REFUNDED", "COD/COP"].includes(
                selectedOrder.paymentStatus,
              ) ? (
                <strong className="order-status-value">{selectedOrder.paymentStatus}</strong>
              ) : (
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
                      "FAILED",
                    ] as PaymentStatus[]
                  ).map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              )}
            </label>
            <label>
              Total amount (read-only)
              <input type="number" value={selectedOrder.total} readOnly />
            </label>
            <label>
              Fulfillment
              <select
                value={selectedOrder.fulfillment}
                disabled={
                  isStaff ||
                  Boolean(updatingOrderId) ||
                  selectedOrder.isHistorical
                }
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
                disabled={
                  isStaff ||
                  Boolean(updatingOrderId) ||
                  selectedOrder.isHistorical
                }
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
                disabled={
                  Boolean(updatingOrderId) ||
                  selectedOrder.isHistorical ||
                  isStaff
                }
                readOnly={isStaff}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    fulfillmentInfo: event.target.value,
                  })
                }
              />
            </label>
            <label className="full">
              Customer notes
              <textarea
                rows={3}
                value={selectedOrder.notes}
                maxLength={2000}
                disabled={
                  Boolean(updatingOrderId) ||
                  selectedOrder.isHistorical ||
                  isStaff
                }
                readOnly={isStaff}
                onChange={(event) =>
                  updateOrder(selectedOrder.id, {
                    notes: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Customer email
              <input value={selectedOrder.email || ""} readOnly />
            </label>
            <label className="full">
              Customer address
              <textarea rows={2} value={selectedOrder.address || ""} readOnly />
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
                  : "Payment verified"}
              </Button>
            </div>
          )}
          {!selectedOrder.isHistorical &&
            selectedOrder.balancePaymentStatus === "FOR VERIFICATION" && (
              <div className="admin-payment-proof">
                <strong>Remaining balance verification</strong>
                <p>
                  Verify ₱{Number(selectedOrder.balancePaymentAmount || 0).toLocaleString()} against
                  the receipt before marking the order fully paid.
                </p>
                <Button
                  disabled={balanceVerifying || Boolean(updatingOrderId)}
                  onClick={() => void verifyBalancePayment()}
                >
                  {balanceVerifying ? "Verifying…" : "Payment verified"}
                </Button>
              </div>
            )}
          {selectedOrder.approvedAt && (
            <p>
              Approved · Verified downpayment: ₱
              {(selectedOrder.verifiedDownpayment || 0).toLocaleString()}
              {" · "}Remaining balance:{" "}
              {displayedRemainingBalance === null
                ? "Not recorded"
                : `₱${Number(displayedRemainingBalance).toLocaleString()}`}
            </p>
          )}
          <div className="admin-payment-proof">
            <strong>Payment receipts</strong>
            {selectedOrder.isHistorical ? (
              <span>Archived proof access is not enabled.</span>
            ) : (
              <div className="order-payment-receipts">
                {[
                  {
                    key: "downpayment",
                    label: "Downpayment receipt",
                    path: selectedOrder.paymentProofPath,
                  },
                  {
                    key: "balance",
                    label: "Balance payment receipt",
                    path: selectedOrder.balancePaymentProofPath,
                  },
                ].map((proof) => (
                  <div key={proof.key}>
                    <strong>{proof.label}</strong>
                    {proof.path && paymentProofUrls[proof.key] ? (
                      <a
                        href={paymentProofUrls[proof.key]}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img
                          src={paymentProofUrls[proof.key]}
                          alt={proof.label}
                          onError={() => {
                            setPaymentProofUrls((current) => {
                              const next = { ...current }
                              delete next[proof.key]
                              return next
                            })
                            setPaymentProofErrors((current) => ({
                              ...current,
                              [proof.key]: "Receipt link expired. Reopen this order to refresh it.",
                            }))
                          }}
                        />
                      </a>
                    ) : proof.path ? (
                      <span>
                        {paymentProofErrors[proof.key] || "Loading secure receipt…"}
                      </span>
                    ) : (
                      <span>Not uploaded.</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          {!selectedOrder.isHistorical && (
            <>
              {statusAction && (
                <div className="admin-order-stage-actions">
                  <Button
                    disabled={Boolean(updatingOrderId) || statusActionBlockedByPayment}
                    onClick={() =>
                      void persistOrderState(
                        selectedOrder,
                        { status: statusAction.status },
                        statusAction.label === "Preparing"
                          ? "Customer notified that baking has started."
                          : statusAction.label === "For delivery"
                            ? "Customer notified that the order is on the way."
                            : statusAction.label === "Completed"
                              ? "Customer notified that the order was handed over."
                              : "Customer notified that the order is ready.",
                      )
                    }
                  >
                    {statusAction.label}
                  </Button>
                  {statusActionBlockedByPayment && (
                    <small>Verify the remaining online payment before delivery or completion.</small>
                  )}
                </div>
              )}
              <div className="admin-refund-panel">
                <strong>Refund</strong>
                {selectedOrder.refundRequest && (
                  <p>
                    {selectedOrder.refundRequest.status} · ₱
                    {Number(selectedOrder.refundRequest.amount).toLocaleString()} ·{" "}
                    {selectedOrder.refundRequest.reason}
                    {selectedOrder.refundRequest.decisionReason &&
                      ` · ${selectedOrder.refundRequest.decisionReason}`}
                  </p>
                )}
                {(isStaff && (!selectedOrder.refundRequest ||
                  selectedOrder.refundRequest.status === "REJECTED") &&
                  verifiedRefundAmount > 0 && (
                    <>
                      <label>
                        Refund reason
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={refundReason}
                          onChange={(event) => setRefundReason(event.target.value)}
                          placeholder="Explain why this order needs a refund"
                        />
                      </label>
                      <Button
                        variant="secondary"
                        disabled={refundSaving || !refundReason.trim()}
                        onClick={() => void requestRefund()}
                      >
                        {refundSaving ? "Submitting…" : "Request refund"}
                      </Button>
                    </>
                  ))}
                {selectedOrder.refundRequest?.status === "PENDING" && (
                  isStaff ? (
                    <span>Awaiting Admin approval.</span>
                  ) : (
                    <>
                      <label>
                        Rejection reason (required only when rejecting)
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={refundReason}
                          onChange={(event) => setRefundReason(event.target.value)}
                        />
                      </label>
                      <div>
                        <Button
                          disabled={refundSaving}
                          onClick={() => void decideRefund("APPROVE")}
                        >
                          Approve refund
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={refundSaving || !refundReason.trim()}
                          onClick={() => void decideRefund("REJECT")}
                        >
                          Reject refund
                        </Button>
                      </div>
                    </>
                  )
                )}
                {selectedOrder.refundRequest?.status === "APPROVED" &&
                  (isStaff ? (
                    <Button
                      variant="secondary"
                      disabled={refundSaving}
                      onClick={() => void markRefundSent()}
                    >
                      {refundSaving ? "Saving…" : "Refund sent"}
                    </Button>
                  ) : (
                    <span>Waiting for Staff to confirm the refund was sent.</span>
                  ))}
                {refundError && <p className="admin-form-error" role="alert">{refundError}</p>}
              </div>
              <OrderConversation order={selectedOrder} viewerRole={workspaceRole} />
            </>
          )}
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
            {!isStaff && (
              <Button
                disabled={updatingOrderId === selectedOrder.id || selectedOrder.isHistorical}
                onClick={() => void saveOrderEdits(selectedOrder)}
              >
                {updatingOrderId === selectedOrder.id ? "Saving…" : "Save changes"}
              </Button>
            )}
            {canCancelOrder && <Button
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
            </Button>}
            {!isStaff && (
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
            )}
          </div>
        </section>
      )}
    </div>
  )
}
