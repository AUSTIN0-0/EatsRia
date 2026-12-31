import { PaymentStatus } from "../../types"

import { Button } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function PaymentsSection({ d }: { d: AdminCtx }) {
  const {
    isAwaitingApproval,
    orders,
    persistOrderState,
    updatingOrderId,
    viewPaymentReceipt,
    workspaceRole,
  } = d

  return (
    <section className="admin-panel payment-management">
      <div className="admin-panel-heading">
        <div>
          <span>Verification and payment history</span>
          <h2>Customer payments</h2>
        </div>
      </div>
      {orders.map((order) => (
        <article key={order.id}>
          <div>
            <strong>{order.id}</strong>
            <span>
              {order.customerName} · {order.paymentMethod}
            </span>
            <small>
              {order.proofName || "No proof uploaded"} · ₱{order.total.toLocaleString()}
            </small>
            {isAwaitingApproval(order) && (
              <small>Approval pending — use Orders → review the proof → verify/confirm.</small>
            )}
            {order.paymentProofPath ? (
              <Button variant="secondary" onClick={() => void viewPaymentReceipt(order)}>
                View Payment Receipt
              </Button>
            ) : order.paymentMethod === "COD/COP" ? (
              <small>No payment proof required — Cash on Delivery.</small>
            ) : (
              <small>No payment receipt uploaded.</small>
            )}
          </div>
          {workspaceRole === "STAFF" ||
          ["DOWNPAYMENT VERIFIED", "PAID", "REFUNDED", "COD/COP"].includes(order.paymentStatus) ? (
            <strong>{order.paymentStatus}</strong>
          ) : (
            <select
              value={order.paymentStatus}
              disabled={Boolean(updatingOrderId) || isAwaitingApproval(order)}
              onChange={(event) => {
                const paymentStatus = event.target.value as PaymentStatus
                void persistOrderState(
                  order,
                  { paymentStatus },
                  `Order ${order.id} payment status updated to ${paymentStatus}.`,
                )
              }}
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
        </article>
      ))}
    </section>
  )
}
