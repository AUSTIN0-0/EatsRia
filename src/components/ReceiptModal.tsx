import { Order } from "../types"
import {
  formatOrderDateTime,
  paymentMethodLabel,
  paymentStatusLabel,
  safeProductImage,
} from "../utils/helpers"
import { Button, Icon } from "./ui"

export function ReceiptModal({ order, close }: { order: Order; close: () => void }) {
  const downloadReceipt = () => {
    const canvas = document.createElement("canvas")
    canvas.width = 1100
    canvas.height = 1550 + order.items.length * 90
    const context = canvas.getContext("2d")
    if (!context) return
    context.fillStyle = "#fff9f0"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = "#f7d7df"
    context.fillRect(0, 0, canvas.width, 190)
    context.fillStyle = "#713b4c"
    context.font = "bold 58px Georgia"
    context.fillText("EATS Ria", 70, 90)
    context.font = "24px Arial"
    context.fillText(order.isHistorical ? "HISTORICAL ORDER SUMMARY" : "CUSTOMER RECEIPT", 70, 135)
    let y = 245
    const line = (label: string, value: string, emphasized = false) => {
      context.fillStyle = "#9b5066"
      context.font = "22px Arial"
      context.fillText(label.toUpperCase(), 70, y)
      context.fillStyle = "#3f2d31"
      context.font = `${emphasized ? "bold 30px" : "25px"} Arial`
      context.fillText(value, 390, y)
      y += 55
    }
    line("Order Number", order.id, true)
    line("Order Date", order.createdAt ? formatOrderDateTime(order.createdAt) : order.date)
    y += 20
    line("Customer", order.customerName)
    line("Contact", order.contact)
    line("Email", order.email)
    if (order.celebrantName) line("Celebrant", order.celebrantName)
    if (order.celebrantAge) line("Celebrant Age", order.celebrantAge)
    y += 30
    context.font = "bold 30px Georgia"
    context.fillStyle = "#713b4c"
    context.fillText("ORDER DETAILS", 70, y)
    y += 55
    order.items.forEach((item) => {
      line(
        item.name,
        `${item.flavor}, ${item.size}, ${item.frosting || "Creamy Frosting"}, ${item.design || "Standard"} · Qty ${item.quantity} · ₱${(item.price * item.quantity).toLocaleString()}`,
      )
    })
    y += 20
    line("Delivery / Pickup", `${order.fulfillment} · ${order.fulfillmentInfo}`)
    line("Courier", order.courier || "Not applicable")
    line("Preferred Schedule", `${order.preferredDate} · ${order.preferredTime}`)
    line("Payment Method", paymentMethodLabel(order.paymentMethod))
    line("Payment Status", paymentStatusLabel(order.paymentStatus))
    line(
      "Payment Proof",
      order.paymentProofPath
        ? "Saved securely"
        : order.paymentMethod === "COD/COP"
          ? "Not required — Cash on Delivery"
          : "Not available",
    )
    if (Number(order.rushFee || 0) > 0) {
      line(
        "Items Subtotal",
        `₱${Math.max(0, order.total - Number(order.rushFee)).toLocaleString()}`,
      )
      line("Rush Order Fee", `₱${Number(order.rushFee).toLocaleString()}`)
    }
    line("Total Amount", `₱${order.total.toLocaleString()}`, true)
    line("Order Status", order.status, true)
    context.fillStyle = "#f7d7df"
    context.fillRect(0, canvas.height - 120, canvas.width, 120)
    context.fillStyle = "#713b4c"
    context.font = "22px Arial"
    context.fillText("Guaranteed freshly baked · Creamy Frosting", 70, canvas.height - 62)
    const link = document.createElement("a")
    link.href = canvas.toDataURL("image/png")
    link.download = `${order.id}-receipt.png`
    link.click()
  }
  return (
    <div className="overlay receipt-overlay">
      <article className="receipt">
        <button className="modal-close" onClick={close}>
          <Icon name="close" />
        </button>
        <header>
          <img src="/assets/2a73f.png" alt="EATS Ria" />
          <div>
            <span>Customer receipt</span>
            <h2>EATS Ria</h2>
          </div>
        </header>
        <div className="receipt-number">
          <div>
            <span>Order Number</span>
            <strong>{order.id}</strong>
          </div>
          <div>
            <span>Order Date &amp; Time</span>
            <strong>
              {order.createdAt
                ? formatOrderDateTime(order.createdAt)
                : order.date || "Date unavailable"}
            </strong>
          </div>
        </div>
        <section>
          <h3>Customer Information</h3>
          <p>
            <span>Customer Name</span>
            <strong>{order.customerName}</strong>
          </p>
          <p>
            <span>Contact Number</span>
            <strong>{order.contact}</strong>
          </p>
          <p>
            <span>Email</span>
            <strong>{order.email}</strong>
          </p>
          {order.celebrantName && (
            <p>
              <span>Celebrant</span>
              <strong>
                {order.celebrantName}
                {order.celebrantAge ? ` · Age ${order.celebrantAge}` : ""}
              </strong>
            </p>
          )}
        </section>
        <section>
          <h3>Order Details</h3>
          {order.items.map((item) => (
            <div className="receipt-item" key={item.id}>
              <img src={safeProductImage(item.image)} alt={item.name} />
              <div>
                <strong>{item.name}</strong>
                <span>
                  {item.flavor} · {item.size} · {item.frosting || "Creamy Frosting"} ·{" "}
                  {item.design || "Standard"}
                </span>
                {item.message && <span>Message: {item.message}</span>}
                {item.theme && <span>Theme: {item.theme}</span>}
                {item.cupcakeDesign && <span>Cupcake design: {item.cupcakeDesign}</span>}
                {item.personalizedFor && <span>Personalized for: {item.personalizedFor}</span>}
                {item.instructions && <span>Instructions: {item.instructions}</span>}
                <small>
                  Qty {item.quantity} × ₱{item.price.toLocaleString()}
                </small>
              </div>
              <b>₱{(item.price * item.quantity).toLocaleString()}</b>
            </div>
          ))}
        </section>
        <section>
          <h3>Delivery / Pickup</h3>
          <p>
            <span>{order.fulfillment}</span>
            <strong>{order.fulfillmentInfo}</strong>
          </p>
          <p>
            <span>Courier</span>
            <strong>{order.courier || "Not applicable"}</strong>
          </p>
          <p>
            <span>Preferred schedule</span>
            <strong>
              {order.preferredDate} · {order.preferredTime}
            </strong>
          </p>
        </section>
        <section>
          <h3>Payment</h3>
          <p>
            <span>Payment Method</span>
            <strong>{paymentMethodLabel(order.paymentMethod)}</strong>
          </p>
          <p>
            <span>Payment Status</span>
            <strong>{paymentStatusLabel(order.paymentStatus)}</strong>
          </p>
          {Number(order.rushFee || 0) > 0 && (
            <>
              <p>
                <span>Items Subtotal</span>
                <strong>
                  ₱{Math.max(0, order.total - Number(order.rushFee)).toLocaleString()}
                </strong>
              </p>
              <p>
                <span>Rush Order Fee</span>
                <strong>₱{Number(order.rushFee).toLocaleString()}</strong>
              </p>
            </>
          )}
          <p className="receipt-total">
            <span>Total Amount</span>
            <strong>₱{order.total.toLocaleString()}</strong>
          </p>
          <div className="receipt-payment-proof">
            <span>Payment Proof</span>
            {order.paymentMethod === "COD/COP" && !order.paymentProofPath ? (
              <strong>No payment proof required — Cash on Delivery.</strong>
            ) : order.paymentProofPath ? (
              <strong>Payment proof saved securely for verification.</strong>
            ) : (
              <strong>Payment proof is not available.</strong>
            )}
          </div>
        </section>
        <footer>
          <span className="status-pill">{order.status}</span>
          <div>
            <Button variant="secondary" onClick={() => window.print()}>
              Print receipt
            </Button>
            <Button onClick={() => void downloadReceipt()}>Download PNG</Button>
          </div>
        </footer>
      </article>
    </div>
  )
}
