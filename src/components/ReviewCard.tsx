import { Product, Review } from "../types"
import { safeProductImage } from "../utils/helpers"
import { Icon } from "./ui"

export function ReviewCard({ review, onOpen }: { review: Review; onOpen?: () => void }) {
  const displayName = review.displayName?.trim() || "Anonymous"
  const content = (
    <>
      <div className="review-avatar" aria-hidden="true">
        {review.customerPhoto ? (
          <img src={safeProductImage(review.customerPhoto)} alt="" />
        ) : (
          displayName.charAt(0).toUpperCase()
        )}
      </div>
      <div className="review-card-content">
        <div className="review-meta">
          <strong>
            {displayName}
            {review.isDemo ? (
              <small className="demo-review-badge">DEMO</small>
            ) : (
              <small className="verified-review-badge">Verified purchase</small>
            )}
          </strong>
          <span aria-label={`${review.rating} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, index) => (
              <Icon
                name="star"
                className={index < review.rating ? "filled-star" : ""}
                key={index}
              />
            ))}
          </span>
          <time>
            {review.isDemo ? "Preview only" : new Date(review.createdAt).toLocaleDateString()}
          </time>
        </div>
        <p>{review.text}</p>
      </div>
    </>
  )
  return onOpen ? (
    <button
      className="review-card"
      type="button"
      onClick={onOpen}
      aria-label={`Open ${review.productName || "product"} reviews`}
    >
      {content}
    </button>
  ) : (
    <article className="review-card">{content}</article>
  )
}

export const demoReviewsForProduct = (product: Product): Review[] => {
  const names = ["Mia", "Ana", "Bea"]
  const descriptions = [
    `${product.name} looks beautifully finished, with a soft texture and balanced sweetness in this design preview.`,
    `This sample highlights the thoughtful details and homemade feel customers can expect from a ${product.category.toLowerCase()}.`,
    `A lovely preview of ${product.name}, with elegant decoration and a flavor combination suited to a special celebration.`,
  ]
  return [0, 1].map((index) => ({
    id: `demo-${product.id}-${index + 1}`,
    productId: product.id,
    productName: product.name,
    displayName: names[(product.id + index) % names.length],
    rating: 4 + ((product.id + index) % 2),
    text: descriptions[(product.id + index) % descriptions.length],
    createdAt: "2025-01-01T00:00:00.000Z",
    isDemo: true,
  }))
}
