import { safeProductImage } from "../../utils/helpers"
import { Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function ReviewsSection({ d }: { d: AdminCtx }) {
  const {
    filteredAdminReviews,
    reviewRating,
    reviewSearch,
    reviewsError,
    reviewsLoading,
    setDeleteReviewTarget,
    setReviewRating,
    setReviewSearch,
    setSelectedAdminReview,
    updateReviewStatus,
  } = d

  return (
    <section className="admin-panel reviews-management">
      <div className="admin-panel-heading">
        <div>
          <span>Customer management</span>
          <h2>Reviews</h2>
        </div>
      </div>
      <div className="reviews-admin-toolbar">
        <label>
          <Icon name="search" />
          <input
            value={reviewSearch}
            onChange={(event) => setReviewSearch(event.target.value)}
            placeholder="Search customer, product, or review"
            aria-label="Search reviews"
          />
        </label>
        <select
          value={reviewRating}
          onChange={(event) => setReviewRating(event.target.value)}
          aria-label="Filter reviews by rating"
        >
          <option value="ALL">All ratings</option>
          {[5, 4, 3, 2, 1].map((rating) => (
            <option value={rating} key={rating}>
              {rating} stars
            </option>
          ))}
        </select>
      </div>
      {reviewsLoading && <p className="admin-empty-copy">Loading reviews…</p>}
      {reviewsError && <p className="settings-error">{reviewsError}</p>}
      {!reviewsLoading && !reviewsError && filteredAdminReviews.length === 0 && (
        <div className="review-empty-state">
          <Icon name="star" />
          <strong>No customer reviews yet.</strong>
          <p>Verified customer submissions will appear here.</p>
        </div>
      )}
      <div className="admin-review-list">
        {filteredAdminReviews.map((review) => (
          <article key={review.id}>
            <button className="admin-review-summary" onClick={() => setSelectedAdminReview(review)}>
              <span className="admin-review-customer">
                {review.customerPhoto ? (
                  <img src={safeProductImage(review.customerPhoto)} alt="" />
                ) : (
                  <i>{(review.customerName || review.displayName || "C").slice(0, 1)}</i>
                )}
                <span>
                  <strong>{review.customerName || review.displayName}</strong>
                  <small>{review.customerEmail || "Verified customer"}</small>
                </span>
              </span>
              <span className="admin-review-product">
                {review.productImage && <img src={review.productImage} alt="" />}
                <strong>{review.productName || `Product ${review.productId}`}</strong>
              </span>
              <span className="admin-review-rating">
                <strong>
                  {"★".repeat(review.rating)}
                  {"☆".repeat(5 - review.rating)}
                </strong>
                <small>{new Date(review.createdAt).toLocaleDateString()}</small>
              </span>
              <span className={`review-status ${review.status === "HIDDEN" ? "hidden" : ""}`}>
                {review.status || "PUBLISHED"}
              </span>
            </button>
            <p>{review.text}</p>
            <div className="admin-review-actions">
              <button
                onClick={() =>
                  void updateReviewStatus(
                    review,
                    review.status === "HIDDEN" ? "PUBLISHED" : "HIDDEN",
                  )
                }
              >
                {review.status === "HIDDEN" ? "Publish" : "Hide"}
              </button>
              <button onClick={() => setDeleteReviewTarget(review)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
