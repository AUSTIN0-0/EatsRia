import { useState, useEffect } from "react"
import { apiRequest } from "../lib/backend"
import { Product, Review } from "../types"
import { SectionTitle } from "../components/ui"
import { ReviewCard, demoReviewsForProduct } from "../components/ReviewCard"

export function ReviewsDirectoryPage({
  products,
  viewReviews,
}: {
  products: Product[]
  viewReviews: (product: Product) => void
}) {
  const [reviewsByProduct, setReviewsByProduct] = useState<Record<number, Review[]>>({})
  const [reviewsLoading, setReviewsLoading] = useState(true)
  useEffect(() => {
    let active = true
    Promise.all(
      products.map(async (product) => {
        try {
          const result = await apiRequest<{ reviews: Review[] }>(`/reviews/${product.id}`)
          return [product.id, result.reviews] as const
        } catch {
          return [product.id, []] as const
        }
      }),
    ).then((entries) => {
      if (!active) return
      setReviewsByProduct(Object.fromEntries(entries))
      setReviewsLoading(false)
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
        text="Choose a cake to read its complete review collection. Reviews are kept separate for every product."
      />
      {!reviewsLoading && (
        <div className="reviews-category-list">
          {categories.map((category) => (
            <section className="reviews-category-section" key={category}>
              <div className="reviews-category-heading">
                <span className="product-category">{category}</span>
                <h2>{category} Reviews</h2>
              </div>
              <div className="reviews-cake-grid">
                {products
                  .filter((product) => product.category === category)
                  .flatMap((product) => {
                    const realReviews = reviewsByProduct[product.id] || []
                    const displayReviews = realReviews.length
                      ? realReviews
                      : demoReviewsForProduct(product)
                    return displayReviews.map((review) => (
                      <ReviewCard
                        review={{ ...review, productName: product.name }}
                        onOpen={() => viewReviews(product)}
                        key={`${product.id}-${review.id}`}
                      />
                    ))
                  })}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  )
}
