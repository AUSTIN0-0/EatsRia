import { useState } from "react"

import { Button } from "../../components/ui"
import { apiRequest } from "../../lib/backend"
import type { Order } from "../../types"

type RefundSupportPanelProps = {
  order: Order
  viewerRole: "ADMIN" | "STAFF"
  onOrderUpdate: (order: Order) => void
}

export function RefundSupportPanel({
  order,
  viewerRole,
  onOrderUpdate,
}: RefundSupportPanelProps) {
  const [refundReason, setRefundReason] = useState("")
  const [refundError, setRefundError] = useState("")
  const [refundSaving, setRefundSaving] = useState(false)
  const isStaff = viewerRole === "STAFF"
  const orderEndpoint = order.userId
    ? `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}`
    : ""
  const verifiedRefundAmount = Math.min(
    Number(order.total || 0),
    Number(order.verifiedDownpayment || 0) +
      Number(order.verifiedBalancePayment || 0) ||
      (order.paymentStatus === "PAID" ? Number(order.total) : 0),
  )

  const requestRefund = async () => {
    if (refundSaving) return
    if (!orderEndpoint) {
      setRefundError("Refund requests are unavailable because this order is not linked to a customer account.")
      return
    }
    if (!refundReason.trim()) {
      setRefundError("Enter a refund reason before sending the request.")
      return
    }
    setRefundSaving(true)
    setRefundError("")
    try {
      const result = await apiRequest<{ order: Order }>(`${orderEndpoint}/refund-request`, {
        method: "POST",
        body: JSON.stringify({ reason: refundReason.trim() }),
      })
      onOrderUpdate(result.order)
      setRefundReason("")
    } catch (error) {
      setRefundError(error instanceof Error ? error.message : "Refund request could not be sent.")
    } finally {
      setRefundSaving(false)
    }
  }

  const decideRefund = async (decision: "APPROVE" | "REJECT") => {
    if (refundSaving) return
    if (!orderEndpoint) {
      setRefundError("This order is not linked to a customer account, so its refund cannot be processed.")
      return
    }
    if (decision === "REJECT" && !refundReason.trim()) {
      setRefundError("Enter a reason before rejecting the refund.")
      return
    }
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
      onOrderUpdate(result.order)
      setRefundReason("")
    } catch (error) {
      setRefundError(error instanceof Error ? error.message : "Refund decision could not be saved.")
    } finally {
      setRefundSaving(false)
    }
  }

  const markRefundSent = async () => {
    if (refundSaving) return
    if (!orderEndpoint) {
      setRefundError("This order is not linked to a customer account, so its refund cannot be updated.")
      return
    }
    setRefundSaving(true)
    setRefundError("")
    try {
      const result = await apiRequest<{ order: Order }>(`${orderEndpoint}/refund-sent`, {
        method: "POST",
      })
      onOrderUpdate(result.order)
    } catch (error) {
      setRefundError(error instanceof Error ? error.message : "Refund could not be marked sent.")
    } finally {
      setRefundSaving(false)
    }
  }

  return (
    <div
      className="admin-refund-panel"
      id="admin-refund-panel"
      role="region"
      aria-labelledby="admin-refund-heading"
    >
      <div className="admin-refund-heading">
        <div>
          <span>PAYMENT SUPPORT</span>
          <h3 id="admin-refund-heading">Refund review</h3>
        </div>
        {order.refundRequest && (
          <span className={`admin-refund-status ${order.refundRequest.status.toLowerCase()}`}>
            {order.refundRequest.status === "PENDING"
              ? "Awaiting Admin"
              : order.refundRequest.status === "APPROVED"
                ? "Approved · payout pending"
                : order.refundRequest.status === "REJECTED"
                  ? "Declined"
                  : "Refund sent"}
          </span>
        )}
      </div>
      <div className="admin-refund-summary">
        <div className="admin-refund-amount">
          <span>
            {order.refundRequest ? "Requested refund" : "Verified amount available"}
          </span>
          <strong>
            ₱{Number(order.refundRequest?.amount ?? verifiedRefundAmount).toLocaleString()}
          </strong>
          <small>
            {order.refundRequest
              ? `Requested by ${order.refundRequest.requestedByName}`
              : "Calculated from verified payments"}
          </small>
        </div>
        {order.refundRequest ? (
          <div className="admin-refund-reason">
            <span>Staff reason</span>
            <p>{order.refundRequest.reason}</p>
            {order.refundRequest.decisionReason && (
              <p className="admin-refund-decision">
                <strong>Admin decision:</strong> {order.refundRequest.decisionReason}
              </p>
            )}
          </div>
        ) : (
          <p className="admin-refund-policy">
            {verifiedRefundAmount > 0
              ? "Staff requests the refund. Admin approval is required before payout."
              : "No verified payment is currently available for a refund."}
          </p>
        )}
      </div>
      {!orderEndpoint && (verifiedRefundAmount > 0 || order.refundRequest) && (
        <p className="admin-refund-unavailable" role="status">
          Refund actions require a customer-linked order. This order is not linked to an account
          and cannot use the refund workflow.
        </p>
      )}
      {isStaff &&
        (!order.refundRequest || order.refundRequest.status === "REJECTED") &&
        verifiedRefundAmount > 0 &&
        order.paymentStatus !== "REFUNDED" && (
          <>
            <label>
              <span>Reason for refund request</span>
              <textarea
                rows={2}
                maxLength={500}
                required
                value={refundReason}
                onChange={(event) => {
                  setRefundReason(event.target.value)
                  setRefundError("")
                }}
                placeholder="Explain why this order needs a refund"
              />
              <small>Required for Admin approval · 500 characters maximum</small>
            </label>
            <Button
              className="admin-refund-action"
              variant="secondary"
              disabled={refundSaving || !orderEndpoint}
              onClick={() => void requestRefund()}
            >
              {refundSaving ? "Submitting…" : "Request refund"}
            </Button>
          </>
        )}
      {order.refundRequest?.status === "PENDING" &&
        (isStaff ? (
          <span>Awaiting Admin approval.</span>
        ) : (
          <>
            <label>
              <span>Admin decision reason</span>
              <textarea
                rows={2}
                maxLength={500}
                value={refundReason}
                onChange={(event) => {
                  setRefundReason(event.target.value)
                  setRefundError("")
                }}
                placeholder="Required only when rejecting"
              />
              <small>Required only when rejecting · 500 characters maximum</small>
            </label>
            <div className="admin-refund-actions">
              <Button
                className="admin-refund-action"
                disabled={refundSaving || !orderEndpoint}
                onClick={() => void decideRefund("APPROVE")}
              >
                Approve refund
              </Button>
              <Button
                className="admin-refund-action"
                variant="secondary"
                disabled={refundSaving || !orderEndpoint}
                onClick={() => void decideRefund("REJECT")}
              >
                Reject refund
              </Button>
            </div>
          </>
        ))}
      {order.refundRequest?.status === "APPROVED" &&
        (isStaff ? (
          <Button
            className="admin-refund-action"
            variant="secondary"
            disabled={refundSaving || !orderEndpoint}
            onClick={() => void markRefundSent()}
          >
            {refundSaving ? "Saving…" : "Confirm refund sent"}
          </Button>
        ) : (
          <span>Waiting for Staff to confirm the refund was sent.</span>
        ))}
      {refundError && <p className="admin-form-error" role="alert">{refundError}</p>}
    </div>
  )
}
