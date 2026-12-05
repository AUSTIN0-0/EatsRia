import { useState, useEffect } from "react"
import { apiRequest } from "../lib/backend"
import { Product, Review } from "../types"
import { ReviewCard, demoReviewsForProduct } from "./ReviewCard"
import { Icon } from "./ui"

export function CustomerReviews({
  product,
  viewAllReviews,
}: {
  product: Product
  viewAllReviews: () => void
}) {
  const [realReviews, setRealReviews] = useState<Review[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [reviewsError, setReviewsError] = useState("")
  const loadRealReviews = async () => {
    setReviewsLoading(true)
    try {
      const result = await apiRequest<{ reviews: Review[] }>(`/reviews/${product.id}`)
      setRealReviews(result.reviews)
      setReviewsError("")
    } catch (error) {
      setRealReviews([])
      setReviewsError(
        error instanceof Error ? error.message : "Customer reviews could not be loaded.",
      )
    } finally {
      setReviewsLoading(false)
    }
  }
  useEffect(() => {
    void loadRealReviews()
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === "eats-ria-reviews-updated") {
        void loadRealReviews()
      }
    }
    window.addEventListener("storage", refreshFromStorage)
    return () => window.removeEventListener("storage", refreshFromStorage)
  }, [product.id])
  const reviews = realReviews.length ? realReviews : demoReviewsForProduct(product)
  const genuineAverage = realReviews.length
    ? realReviews.reduce((sum, review) => sum + review.rating, 0) / realReviews.length
    : 0
  return (
    <section className="customer-reviews" id={`product-reviews-${product.id}`}>
      <div className="reviews-heading">
        <div>
          <span className="product-category">Customer Reviews</span>
          <h3>Reviews</h3>
        </div>
        <div className="reviews-heading-actions">
          {realReviews.length > 0 && (
            <div className="rating-summary">
              <strong>
                {realReviews.length
                  ? `${genuineAverage.toFixed(1)} / 5`
                  : "No customer ratings yet"}
              </strong>
              <span>
                {realReviews.length} verified customer review
                {realReviews.length === 1 ? "" : "s"}
              </span>
            </div>
          )}
        </div>
      </div>
      {reviewsLoading && <p className="review-message">Loading customer reviews…</p>}
      {!reviewsLoading && reviewsError && (
        <p className="review-message">Customer reviews are temporarily unavailable.</p>
      )}
      {!reviewsLoading && !reviewsError && realReviews.length === 0 && (
        <p className="review-demo-note">
          Frontend-only design previews are shown for this product until real published reviews are
          available.
        </p>
      )}
      {!reviewsLoading && !reviewsError && reviews.length > 0 ? (
        <>
          <div className="review-list">
            {reviews.slice(0, 3).map((review) => (
              <ReviewCard review={review} onOpen={viewAllReviews} key={review.id} />
            ))}
          </div>
        </>
      ) : (
        <div className="review-empty-state">
          <Icon name="star" />
          <strong>No reviews yet</strong>
          <p>Purchased this cake? Be the first verified customer to review it.</p>
        </div>
      )}
      <p className="review-eligibility">
        Purchased customers can write a review from Purchases after the order is completed.
      </p>
    </section>
  )
}
