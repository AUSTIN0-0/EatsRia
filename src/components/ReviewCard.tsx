import { Review } from "../types"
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
            <small className="verified-review-badge">Verified purchase</small>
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
          <time>{new Date(review.createdAt).toLocaleDateString()}</time>
        </div>
        <p>{review.text}</p>
        {review.photo && (
          <img
            className="review-photo"
            src={safeProductImage(review.photo)}
            alt={`Photo shared by ${displayName} in this review`}
          />
        )}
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
