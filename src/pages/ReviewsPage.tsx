import { useState, useEffect } from "react"
import { apiRequest } from "../lib/backend"
import { Product, Review } from "../types"
import { ReviewCard, demoReviewsForProduct } from "../components/ReviewCard"
import { Icon } from "../components/ui"
import { safeProductImage } from "../utils/helpers"

export function ReviewsPage({
  product,
  backToReviews,
}: {
  product: Product
  backToReviews: () => void
}) {
  const [realReviews, setRealReviews] = useState<Review[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [reviewsError, setReviewsError] = useState("")
  useEffect(() => {
    const loadReviews = () => {
      setReviewsLoading(true)
      void apiRequest<{ reviews: Review[] }>(`/reviews/${product.id}`)
        .then((result) => {
          setRealReviews(result.reviews)
          setReviewsError("")
        })
        .catch((error) => {
          setRealReviews([])
          setReviewsError(
            error instanceof Error ? error.message : "Customer reviews could not be loaded.",
          )
        })
        .finally(() => setReviewsLoading(false))
    }
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === "eats-ria-reviews-updated") loadReviews()
    }
    loadReviews()
    window.addEventListener("storage", refreshFromStorage)
    return () => window.removeEventListener("storage", refreshFromStorage)
  }, [product.id])
  const reviews = realReviews.length ? realReviews : demoReviewsForProduct(product)
  const genuineAverage = realReviews.length
    ? realReviews.reduce((sum, review) => sum + review.rating, 0) / realReviews.length
    : 0
  return (
    <main className="page-main dedicated-reviews-page">
      <button className="product-back-link" onClick={backToReviews}>
        <Icon name="arrow" /> Back to Reviews
      </button>
      <section className="reviews-page-heading">
        <img src={safeProductImage(product.image)} alt={product.name} />
        <div>
          <span className="product-category">{product.category}</span>
          <h1>{product.name} Reviews</h1>
          <p>
            Real published feedback appears first. Clearly labeled design previews are shown only
            when this product has no customer reviews.
          </p>
        </div>
        {realReviews.length > 0 && (
          <div className="rating-summary">
            <strong>
              {realReviews.length ? `${genuineAverage.toFixed(1)} / 5` : "No customer ratings yet"}
            </strong>
            <span>
              {realReviews.length} verified customer review
              {realReviews.length === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </section>
      {reviewsLoading && <p className="review-message">Loading customer reviews…</p>}
      {!reviewsLoading && reviewsError && (
        <p className="review-message">Customer reviews are temporarily unavailable.</p>
      )}
      {!reviewsLoading && !reviewsError && reviews.length > 0 ? (
        <section className="reviews-page-list review-list">
          {reviews.map((review) => (
            <ReviewCard review={review} key={review.id} />
          ))}
        </section>
      ) : (
        <div className="review-empty-state">
          <Icon name="star" />
          <strong>No reviews available for this cake yet</strong>
          <p>Choose another cake from the Menu to browse its reviews.</p>
        </div>
      )}
    </main>
  )
}
