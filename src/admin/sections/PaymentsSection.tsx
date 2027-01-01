import { useState } from "react"

import { PaymentStatus } from "../../types"
import {
  formatOrderDateTime,
  paymentMethodLabel,
  paymentStatusLabel,
} from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

type PaymentFilter = "ALL" | "REVIEW" | "VERIFIED" | "NO_PROOF"

const paymentAmount = (amount: number) => `₱${amount.toLocaleString()}`

export function PaymentsSection({ d }: { d: AdminCtx }) {
  const {
    isAwaitingApproval,
    navigateAdmin,
    orders,
    persistOrderState,
    setAdminOrderError,
    setOrderDraft,
    setSelectedOrderId,
    setVerifiedDepositInput,
    updatingOrderId,
    viewPaymentReceipt,
    workspaceRole,
  } = d
  const [filter, setFilter] = useState<PaymentFilter>("ALL")
  const [search, setSearch] = useState("")

  const needsReview = (order: (typeof orders)[number]) =>
    isAwaitingApproval(order) || order.balancePaymentStatus === "FOR VERIFICATION"
  const isVerified = (order: (typeof orders)[number]) =>
    ["DOWNPAYMENT VERIFIED", "PAID", "REFUNDED"].includes(order.paymentStatus) ||
    order.balancePaymentStatus === "PAID"
  const missingProof = (order: (typeof orders)[number]) =>
    order.paymentMethod !== "COD/COP" &&
    !order.paymentProofPath &&
    !order.balancePaymentProofPath
  const reviewCount = orders.filter(needsReview).length
  const verifiedCount = orders.filter(isVerified).length
  const verifiedTotal = orders.reduce((sum, order) => {
    if (order.paymentStatus === "REFUNDED") return sum
    const verified = Number(order.verifiedDownpayment || 0) +
      Number(order.verifiedBalancePayment || 0)
    return sum + (order.paymentStatus === "PAID" ? Math.max(verified, order.total) : verified)
  }, 0)
  const filteredOrders = orders
    .filter((order) => {
      const matchesFilter =
        filter === "ALL" ||
        (filter === "REVIEW" && needsReview(order)) ||
        (filter === "VERIFIED" && isVerified(order)) ||
        (filter === "NO_PROOF" && missingProof(order))
      const searchText =
        `${order.id} ${order.customerName} ${order.email} ${paymentMethodLabel(order.paymentMethod)}`.toLowerCase()
      return matchesFilter && searchText.includes(search.trim().toLowerCase())
    })
    .sort((left, right) => {
      const reviewPriority = Number(needsReview(right)) - Number(needsReview(left))
      if (reviewPriority) return reviewPriority
      const leftTime = new Date(left.createdAt || left.date).getTime() || 0
      const rightTime = new Date(right.createdAt || right.date).getTime() || 0
      return rightTime - leftTime
    })
  const openOrder = (order: (typeof orders)[number]) => {
    setSelectedOrderId(order.id)
    setOrderDraft(order)
    setVerifiedDepositInput("")
    setAdminOrderError("")
    navigateAdmin("Orders")
  }

  return (
    <section className="admin-panel payment-management">
      <div className="admin-panel-heading">
        <div>
          <span>Verification and payment history</span>
          <h2>Customer payments</h2>
        </div>
      </div>
      <div className="payment-summary-grid">
        <article>
          <span>Needs review</span>
          <strong>{reviewCount}</strong>
          <small>Payment proof, balance, or COD order awaiting action</small>
        </article>
        <article>
          <span>Orders with verified payment</span>
          <strong>{verifiedCount}</strong>
          <small>{paymentAmount(verifiedTotal)} recorded as received</small>
        </article>
        <article>
          <span>Payment records</span>
          <strong>{orders.length}</strong>
          <small>Orders with payment details</small>
        </article>
      </div>
      <div className="payment-history-toolbar">
        <label className="payment-history-search">
          <Icon name="search" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order, customer, or payment method"
            aria-label="Search customer payments"
          />
        </label>
        <div className="payment-history-filters" aria-label="Filter payment records">
          {([
            ["ALL", `All (${orders.length})`],
            ["REVIEW", `Needs review (${reviewCount})`],
            ["VERIFIED", `Verified (${verifiedCount})`],
            ["NO_PROOF", `No receipt (${orders.filter(missingProof).length})`],
          ] as const).map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={filter === value ? "active" : ""}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="payment-history-result-count">
        Showing {filteredOrders.length} of {orders.length} payment records
      </p>
      {filteredOrders.length === 0 ? (
        <div className="payment-history-empty">
          <Icon name={orders.length ? "search" : "check"} />
          <strong>{orders.length ? "No matching payments" : "No payment records yet"}</strong>
          <span>
            {orders.length
              ? "Try another search or payment filter."
              : "Customer order payments will appear here."}
          </span>
        </div>
      ) : (
        <div className="payment-history-list">
          {filteredOrders.map((order) => {
            const reviewRequired = needsReview(order)
            const downpaymentVerified = Number(order.verifiedDownpayment || 0)
            const balanceVerified = Number(order.verifiedBalancePayment || 0)
            const balanceMethod = order.balancePaymentMethod
              ? ` · ${paymentMethodLabel(order.balancePaymentMethod)}`
              : ""
            const downpaymentLabel =
              order.paymentMethod === "COD/COP"
                ? "Not required"
                : downpaymentVerified > 0
                  ? `Verified · ${paymentAmount(downpaymentVerified)}${Number(order.overpayment || 0) > 0 ? ` · Overpayment ${paymentAmount(Number(order.overpayment))}` : ""}`
                  : order.paymentProofPath
                    ? reviewRequired
                      ? "Awaiting verification"
                      : "Receipt uploaded"
                    : "Receipt not uploaded"
            const balanceLabel =
              order.balancePaymentStatus === "FOR VERIFICATION"
                ? `Awaiting verification${balanceMethod}`
                : order.balancePaymentStatus === "PAID"
                  ? `Verified · ${paymentAmount(balanceVerified || Number(order.balancePaymentAmount || 0))}${balanceMethod}`
                  : order.balancePaymentStatus === "DUE"
                    ? `Due · ${paymentAmount(Number(order.remainingBalance || 0))}`
                    : order.balancePaymentStatus === "NOT_REQUIRED"
                      ? "Not required"
                      : order.balancePaymentProofPath
                        ? "Receipt uploaded"
                        : "Not submitted"
            return (
              <article className="payment-record" key={order.id}>
                <header className="payment-record-heading">
                  <div>
                    <span>{order.customerName} · {paymentMethodLabel(order.paymentMethod)}</span>
                    <h3>{order.id}</h3>
                    <small>
                      {order.email} ·{" "}
                      {order.createdAt
                        ? formatOrderDateTime(order.createdAt)
                        : order.date || "Date unavailable"}
                    </small>
                  </div>
                  <span className={`status-pill${reviewRequired ? " payment-review-pill" : ""}`}>
                    {reviewRequired
                      ? order.status === "PENDING ADMIN CONFIRMATION"
                        ? "Needs admin approval"
                        : "Needs verification"
                      : paymentStatusLabel(order.paymentStatus)}
                  </span>
                </header>
                <div className="payment-record-details">
                  <div>
                    <span>Order total</span>
                    <strong>{paymentAmount(order.total)}</strong>
                  </div>
                  <div>
                    <span>Downpayment</span>
                    <strong>{downpaymentLabel}</strong>
                    {order.proofName && <small>{order.proofName}</small>}
                  </div>
                  <div>
                    <span>Remaining balance</span>
                    <strong>{balanceLabel}</strong>
                    {order.balancePaymentProofName && (
                      <small>{order.balancePaymentProofName}</small>
                    )}
                  </div>
                  {order.refundRequest && (
                    <div>
                      <span>Refund</span>
                      <strong>
                        {order.refundRequest.status} · {paymentAmount(order.refundRequest.amount)}
                      </strong>
                    </div>
                  )}
                </div>
                <footer className="payment-record-actions">
                  {order.paymentProofPath && (
                    <Button
                      variant="secondary"
                      disabled={Boolean(updatingOrderId)}
                      onClick={() => void viewPaymentReceipt(order)}
                    >
                      View downpayment receipt
                    </Button>
                  )}
                  {order.balancePaymentProofPath && (
                    <span className="payment-proof-note">
                      Balance receipt available in order details
                    </span>
                  )}
                  <Button
                    disabled={Boolean(updatingOrderId)}
                    onClick={() => openOrder(order)}
                  >
                    {reviewRequired && !order.isHistorical
                      ? order.status === "PENDING ADMIN CONFIRMATION"
                        ? "Review approval"
                        : "Review & verify"
                      : "View order details"}
                  </Button>
                  {workspaceRole !== "STAFF" &&
                    !["DOWNPAYMENT VERIFIED", "PAID", "REFUNDED", "COD/COP"].includes(
                      order.paymentStatus,
                    ) && (
                      <label className="payment-status-editor">
                        Admin status
                        <select
                          value={order.paymentStatus}
                          disabled={
                            Boolean(updatingOrderId) ||
                            reviewRequired ||
                            Boolean(order.isHistorical)
                          }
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
                            ["PENDING", "FOR VERIFICATION", "FAILED"] as PaymentStatus[]
                          ).map((status) => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </label>
                    )}
                </footer>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
