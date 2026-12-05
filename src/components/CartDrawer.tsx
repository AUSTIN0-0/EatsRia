import { CartItem } from "../types"
import { Button, Icon } from "./ui"
import { safeProductImage } from "../utils/helpers"

export function CartDrawer({
  items,
  close,
  update,
  remove,
  checkout,
}: {
  items: CartItem[]
  close: () => void
  update: (id: number, n: number) => void
  remove: (id: number) => void
  checkout: () => void
}) {
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0)
  return (
    <div className="drawer-overlay" onMouseDown={(e) => e.currentTarget === e.target && close()}>
      <aside className="cart-drawer">
        <div className="drawer-head">
          <div>
            <span>Your sweet picks</span>
            <h2>Shopping cart</h2>
          </div>
          <button onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        {items.length === 0 ? (
          <div className="empty-cart">
            <Icon name="bag" />
            <h3>Your cart is waiting</h3>
            <p>Add something sweet from our menu.</p>
            <Button onClick={close}>Continue shopping</Button>
          </div>
        ) : (
          <>
            <div className="cart-items">
              {items.map((i) => (
                <article key={i.id}>
                  <img src={safeProductImage(i.image)} alt={i.name} />
                  <div>
                    <h3>{i.name}</h3>
                    <p>
                      {i.size} · {i.flavor}
                    </p>
                    <strong>₱{(i.price * i.quantity).toLocaleString()}</strong>
                    <div className="quantity">
                      <button onClick={() => update(i.id, i.quantity - 1)}>
                        <Icon name="minus" />
                      </button>
                      <span>{i.quantity}</span>
                      <button onClick={() => update(i.id, i.quantity + 1)}>
                        <Icon name="plus" />
                      </button>
                      <button className="remove" onClick={() => remove(i.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="cart-total">
              <div>
                <span>Subtotal</span>
                <strong>₱{subtotal.toLocaleString()}</strong>
              </div>
              <p>Delivery fee is calculated at checkout.</p>
              <Button onClick={checkout}>
                Proceed to checkout <Icon name="arrow" />
              </Button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
