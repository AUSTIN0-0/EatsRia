import { useState } from "react"
import { Product } from "../types"
import { Icon, SectionTitle } from "../components/ui"
import { safeProductImage } from "../utils/helpers"

export function GalleryPage({ products }: { products: Product[] }) {
  const [selectedPhoto, setSelectedPhoto] = useState<Product | null>(null)
  return (
    <main className="page-main dedicated-gallery-page">
      <SectionTitle
        eyebrow="The EATS Ria cake journal"
        title="Celebrations we’ve baked"
        text="Browse cake styles, colors, themes, and occasions from our kitchen. Each cake is made to order, so details may be personalized."
      />
      <div className="gallery-page-grid">
        {products.map((product) => (
          <figure key={product.id}>
            <button
              type="button"
              onClick={() => setSelectedPhoto(product)}
              aria-label={`View larger image of ${product.name}`}
            >
              <img
                src={safeProductImage(product.image)}
                alt={`${product.category}: ${product.name}`}
              />
              <figcaption>
                <span>{product.category}</span>
                <strong>{product.name}</strong>
              </figcaption>
            </button>
          </figure>
        ))}
      </div>
      {selectedPhoto && (
        <div
          className="overlay gallery-lightbox"
          onMouseDown={(event) => event.currentTarget === event.target && setSelectedPhoto(null)}
        >
          <figure>
            <button
              type="button"
              className="modal-close"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Close gallery image"
            >
              <Icon name="close" />
            </button>
            <img src={safeProductImage(selectedPhoto.image)} alt={selectedPhoto.name} />
          </figure>
        </div>
      )}
    </main>
  )
}
