import { Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function ReviewDetailModal({ d }: { d: AdminCtx }) {
  const { selectedAdminReview, setSelectedAdminReview } = d

  return (
    <>
      {selectedAdminReview && (
        <div className="overlay">
          <section className="admin-review-detail">
            <button
              className="modal-close"
              onClick={() => setSelectedAdminReview(null)}
              aria-label="Close review details"
            >
              <Icon name="close" />
            </button>
            <span className="eyebrow">Review details</span>
            <h2>{selectedAdminReview.productName || `Product ${selectedAdminReview.productId}`}</h2>
            <p className="admin-review-detail-rating">
              {"★".repeat(selectedAdminReview.rating)}
              {"☆".repeat(5 - selectedAdminReview.rating)}
            </p>
            <p>{selectedAdminReview.text}</p>
            <dl>
              <div>
                <dt>Customer</dt>
                <dd>{selectedAdminReview.customerName || selectedAdminReview.displayName}</dd>
              </div>
              <div>
                <dt>Submitted</dt>
                <dd>{new Date(selectedAdminReview.createdAt).toLocaleString()}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{selectedAdminReview.status || "PUBLISHED"}</dd>
              </div>
              <div>
                <dt>Order</dt>
                <dd>{selectedAdminReview.orderId || "Verified purchase"}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </>
  )
}
