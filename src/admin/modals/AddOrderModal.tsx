import { Order } from "../../types"
import { safeProductImage, sanitizeContact } from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function AddOrderModal({ d }: { d: AdminCtx }) {
  const {
    addManualItem,
    addOrderOpen,
    catalog,
    createManualOrder,
    manualItems,
    manualOrder,
    manualOrderError,
    manualOrderSaving,
    manualTotal,
    setAddOrderOpen,
    setManualItems,
    setManualOrder,
  } = d

  return (
    <>
      {addOrderOpen && (
        <div className="overlay">
          <section className="admin-add-order">
            <button
              className="modal-close"
              onClick={() => setAddOrderOpen(false)}
              aria-label="Close create order"
            >
              <Icon name="close" />
            </button>
            <span className="eyebrow">Manual order</span>
            <h2>Create Order</h2>
            <div className="admin-editor-grid">
              <label>
                Customer Name
                <input
                  value={manualOrder.customerName}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, customerName: event.target.value })
                  }
                />
              </label>
              <label>
                Contact Number
                <input
                  inputMode="numeric"
                  maxLength={11}
                  value={manualOrder.contact}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, contact: sanitizeContact(event.target.value) })
                  }
                />
              </label>
              <label>
                Product
                <select
                  value={manualOrder.productId}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, productId: Number(event.target.value) })
                  }
                >
                  {catalog
                    .filter((product) => product.available !== false)
                    .map((product) => (
                      <option value={product.id} key={product.id}>
                        {product.name} · ₱{product.price.toLocaleString()}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Quantity
                <input
                  type="number"
                  min="1"
                  value={manualOrder.quantity}
                  onChange={(event) =>
                    setManualOrder({
                      ...manualOrder,
                      quantity: Math.max(1, Number(event.target.value)),
                    })
                  }
                />
              </label>
              <label>
                Flavor
                <select
                  value={manualOrder.flavor}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, flavor: event.target.value })
                  }
                >
                  {[
                    "Chocolate",
                    "Vanilla",
                    "Strawberry",
                    "Red Velvet",
                    "Ube",
                    "Mango",
                    "Other",
                  ].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Size
                <select
                  value={manualOrder.size}
                  onChange={(event) => setManualOrder({ ...manualOrder, size: event.target.value })}
                >
                  {["6 inch", "8 inch", "10 inch", "Custom Size"].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label>
                Customization
                <input
                  value={manualOrder.message}
                  placeholder="Message or design request"
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, message: event.target.value })
                  }
                />
              </label>
              <label>
                Unit Price
                <input
                  readOnly
                  value={catalog.find((item) => item.id === manualOrder.productId)?.price || 0}
                />
              </label>
            </div>
            <Button variant="secondary" onClick={addManualItem}>
              Add Product to Order
            </Button>
            <div className="manual-order-items">
              {manualItems.map((item, index) => (
                <article key={`${item.id}-${index}`}>
                  <img src={safeProductImage(item.image)} alt="" />
                  <div>
                    <strong>{item.name}</strong>
                    <small>
                      {item.flavor} · {item.size} · ₱{item.price.toLocaleString()} each
                    </small>
                  </div>
                  <label>
                    Qty
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(event) =>
                        setManualItems((current) =>
                          current.map((entry, itemIndex) =>
                            itemIndex === index
                              ? { ...entry, quantity: Math.max(1, Number(event.target.value)) }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <strong>₱{(item.price * item.quantity).toLocaleString()}</strong>
                  <button
                    onClick={() =>
                      setManualItems((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  >
                    Remove
                  </button>
                </article>
              ))}
            </div>
            <div className="admin-editor-grid manual-fulfillment-fields">
              <label>
                Delivery / Pickup
                <select
                  value={manualOrder.fulfillment}
                  onChange={(event) =>
                    setManualOrder({
                      ...manualOrder,
                      fulfillment: event.target.value as Order["fulfillment"],
                    })
                  }
                >
                  <option>Delivery</option>
                  <option>Personal Pickup</option>
                </select>
              </label>
              <label>
                Payment Method
                <select
                  value={manualOrder.paymentMethod}
                  onChange={(event) =>
                    setManualOrder({
                      ...manualOrder,
                      paymentMethod: event.target.value as Order["paymentMethod"],
                    })
                  }
                >
                  {(["GCash", "Metrobank", "Maribank", "COD/COP"] as const).map((method) => (
                    <option key={method}>{method}</option>
                  ))}
                </select>
              </label>
              <label>
                Preferred Date
                <input
                  type="date"
                  value={manualOrder.preferredDate}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, preferredDate: event.target.value })
                  }
                />
              </label>
              <label>
                Preferred Time
                <input
                  type="time"
                  value={manualOrder.preferredTime}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, preferredTime: event.target.value })
                  }
                />
              </label>
              <label className="full">
                {manualOrder.fulfillment === "Delivery" ? "Delivery Address" : "Pickup Information"}
                <input
                  value={manualOrder.fulfillmentInfo}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, fulfillmentInfo: event.target.value })
                  }
                />
              </label>
              <label className="full">
                Order Notes (optional)
                <textarea
                  rows={3}
                  value={manualOrder.notes}
                  onChange={(event) =>
                    setManualOrder({ ...manualOrder, notes: event.target.value })
                  }
                />
              </label>
            </div>
            <div className="admin-price-summary">
              <span>
                Products<strong>{manualItems.length}</strong>
              </span>
              <span>
                Items<strong>{manualItems.reduce((sum, item) => sum + item.quantity, 0)}</strong>
              </span>
              <span>
                Subtotal<strong>₱{manualTotal.toLocaleString()}</strong>
              </span>
              <span>
                Final Total<strong>₱{manualTotal.toLocaleString()}</strong>
              </span>
            </div>
            {manualOrderError && <p className="admin-form-error">{manualOrderError}</p>}
            <Button onClick={createManualOrder} disabled={manualOrderSaving}>
              {manualOrderSaving ? "Saving Order…" : "Create Order"}
            </Button>
          </section>
        </div>
      )}
    </>
  )
}
