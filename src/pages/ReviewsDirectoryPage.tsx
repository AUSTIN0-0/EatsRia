import { useState, useEffect } from "react"
import { apiRequest } from "../lib/backend"
import { Product, Review } from "../types"
import { Icon, SectionTitle } from "../components/ui"
import { ReviewCard } from "../components/ReviewCard"

export function ReviewsDirectoryPage({
  products,
  viewReviews,
}: {
  products: Product[]
  viewReviews: (product: Product) => void
}) {
  const [reviewsByProduct, setReviewsByProduct] = useState<Record<number, Review[]>>({})
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [reviewsError, setReviewsError] = useState("")
  useEffect(() => {
    let active = true
    setReviewsLoading(true)
    setReviewsError("")
    Promise.all(
      products.map(async (product) => {
        const result = await apiRequest<{ reviews: Review[] }>(`/reviews/${product.id}`)
        return [product.id, result.reviews] as const
      }),
    ).then((entries) => {
      if (!active) return
      setReviewsByProduct(Object.fromEntries(entries))
    }).catch((error) => {
      if (!active) return
      setReviewsByProduct({})
      setReviewsError(
        error instanceof Error ? error.message : "Customer reviews could not be loaded.",
      )
    }).finally(() => {
      if (active) setReviewsLoading(false)
    })
    return () => {
      active = false
    }
  }, [products])
  const categories = [...new Set(products.map((product) => product.category))]
  return (
    <main className="page-main reviews-directory-page">
      <SectionTitle
        eyebrow="Customer cake stories"
        title="Reviews by cake"
        text="Browse published reviews from customers who completed a purchase."
      />
      {reviewsLoading && <p className="review-message">Loading customer reviews…</p>}
      {!reviewsLoading && reviewsError && (
        <p className="review-message">Customer reviews are temporarily unavailable.</p>
      )}
      {!reviewsLoading && !reviewsError && (
        <div className="reviews-category-list">
          {categories.map((category) => {
            const categoryReviews = products
              .filter((product) => product.category === category)
              .flatMap((product) =>
                (reviewsByProduct[product.id] || []).map((review) => ({
                  product,
                  review,
                })),
              )
            return (
              <section className="reviews-category-section" key={category}>
                <div className="reviews-category-heading">
                  <span className="product-category">{category}</span>
                  <h2>{category} Reviews</h2>
                </div>
                {categoryReviews.length ? (
                  <div className="reviews-cake-grid">
                    {categoryReviews.map(({ product, review }) => (
                      <ReviewCard
                        review={{ ...review, productName: product.name }}
                        onOpen={() => viewReviews(product)}
                        key={`${product.id}-${review.id}`}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="review-empty-state">
                    <Icon name="star" />
                    <strong>No published reviews in this category yet</strong>
                    <p>Reviews from completed purchases will appear here.</p>
                  </div>
                )}
              </section>
            )
          })}
          {categories.length === 0 && (
            <div className="review-empty-state">
              <Icon name="star" />
              <strong>No published customer reviews yet</strong>
              <p>Reviews from completed purchases will appear here.</p>
            </div>
          )}
        </div>
      )}
    </main>
  )
}
