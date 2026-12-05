import { Product } from "../types"
import { safeProductImage } from "../utils/helpers"
import { Button, Icon } from "./ui"

export function ProductCard({
  product,
  onView,
  onAdd,
  onBuy,
}: {
  product: Product
  onView: () => void
  onAdd: () => void
  onBuy: () => void
}) {
  return (
    <article className="product-card">
      <button
        className="product-image product-image-button"
        type="button"
        onClick={onView}
        aria-label={`Configure ${product.name}`}
      >
        <img src={safeProductImage(product.image)} alt={product.name} />
        {product.tag && <span className="pill">{product.tag}</span>}
      </button>
      <div className="product-info">
        <span className="product-category">{product.category}</span>
        <button className="product-title-button" type="button" onClick={onView}>
          <h3>{product.name}</h3>
        </button>
        <p>{product.description}</p>
        <div className="product-bottom">
          <strong>Starting at ₱{product.price.toLocaleString()}</strong>
        </div>
        <div className="product-actions">
          <Button onClick={onAdd} disabled={product.available === false}>
            <Icon name="bag" />{" "}
            {product.available === false ? "Currently unavailable" : "Add to cart"}
          </Button>
          <Button variant="ghost" onClick={onBuy} disabled={product.available === false}>
            Buy now
          </Button>
        </div>
      </div>
    </article>
  )
}
