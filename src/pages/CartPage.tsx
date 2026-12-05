import { CartItem, Page } from "../types"
import { Button, Icon } from "../components/ui"
import { cartSignature, safeProductImage } from "../utils/helpers"

export function CartPage({
  items,
  update,
  remove,
  setPage,
  checkout,
  editItem,
  selectedIds,
  setSelectedIds,
  canShop,
  requestAccess,
}: {
  items: CartItem[]
  update: (item: CartItem, quantity: number) => void
  remove: (item: CartItem) => void
  setPage: (page: Page) => void
  checkout: () => void
  editItem: (item: CartItem) => void
  selectedIds: number[]
  setSelectedIds: React.Dispatch<React.SetStateAction<number[]>>
  canShop: boolean
  requestAccess: () => void
}) {
  const subtotal = items
    .filter((item) => selectedIds.includes(item.id))
    .reduce((sum, item) => sum + item.price * item.quantity, 0)
  return (
    <main className="page-main cart-page">
      <div className="cart-page-heading">
        <span className="eyebrow">Your sweet picks</span>
        <h1>Shopping cart</h1>
        <p>Review your cake details before continuing to checkout.</p>
      </div>
      {items.length === 0 ? (
        <div className="empty-cart cart-page-empty">
          <Icon name="bag" />
          <h3>Your cart is waiting</h3>
          <p>
            {canShop
              ? "Add something sweet from our menu."
              : "Log in or choose Continue as Guest before adding cakes."}
          </p>
          <Button onClick={canShop ? () => setPage("menu") : requestAccess}>
            {canShop ? "Browse the menu" : "Log in or continue as guest"}
          </Button>
        </div>
      ) : (
        <div className="cart-page-layout">
          <section className="cart-page-items">
            {items.map((item) => (
              <article key={cartSignature(item)}>
                <input
                  className="cart-select-item"
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  onChange={(event) =>
                    setSelectedIds((current) =>
                      event.target.checked
                        ? [...new Set([...current, item.id])]
                        : current.filter((id) => id !== item.id),
                    )
                  }
                  aria-label={`Select ${item.name} for checkout`}
                />
                <button
                  className="cart-product-link cart-product-image"
                  onClick={() => editItem(item)}
                >
                  <img src={safeProductImage(item.image)} alt={item.name} />
                </button>
                <div className="cart-product-copy">
                  <span className="product-category">{item.category}</span>
                  <button className="cart-product-link" onClick={() => editItem(item)}>
                    <h2>{item.name}</h2>
                  </button>
                  <p className="cart-cake-description">{item.description}</p>
                  <p className="cart-product-details">
                    {item.size} · {item.flavor} · {item.frosting || "Creamy Frosting"} ·{" "}
                    {item.design || "Standard design"}
                    {item.message ? ` · “${item.message}”` : ""}
                  </p>
                  <button className="cart-remove" onClick={() => remove(item)}>
                    Remove item
                  </button>
                </div>
                <div className="quantity cart-page-quantity">
                  <button onClick={() => update(item, item.quantity - 1)}>
                    <Icon name="minus" />
                  </button>
                  <span>{item.quantity}</span>
                  <button onClick={() => update(item, item.quantity + 1)}>
                    <Icon name="plus" />
                  </button>
                </div>
                <strong>₱{(item.price * item.quantity).toLocaleString()}</strong>
              </article>
            ))}
            <Button variant="secondary" onClick={() => setPage("menu")}>
              Continue shopping
            </Button>
          </section>
          <aside className="cart-summary-card">
            <span>Order summary</span>
            <h2>Your total</h2>
            <div>
              <span>Subtotal</span>
              <strong>₱{subtotal.toLocaleString()}</strong>
            </div>
            <div>
              <span>Delivery fee</span>
              <small>Calculated after courier booking</small>
            </div>
            <div className="cart-grand-total">
              <span>Total amount</span>
              <strong>₱{subtotal.toLocaleString()}</strong>
            </div>
            <Button disabled={selectedIds.length === 0} onClick={checkout}>
              Checkout selected items <Icon name="arrow" />
            </Button>
            <p>
              <Icon name="check" /> Your selections are saved while you checkout.
            </p>
          </aside>
        </div>
      )}
    </main>
  )
}
