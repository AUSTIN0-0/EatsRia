import { paymentMethodLabel } from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function PaymentReceiptModal({ d }: { d: AdminCtx }) {
  const {
    closePaymentReceipt,
    paymentReceiptError,
    paymentReceiptLoading,
    paymentReceiptOrder,
    paymentReceiptUrl,
    setPaymentReceiptError,
    setPaymentReceiptExpiresAt,
    setPaymentReceiptUrl,
    viewPaymentReceipt,
  } = d

  return (
    <>
      {paymentReceiptOrder && (
        <div className="overlay">
          <section className="payment-receipt-modal">
            <button
              className="modal-close"
              onClick={closePaymentReceipt}
              aria-label="Close payment receipt"
            >
              <Icon name="close" />
            </button>
            <span className="eyebrow">Secure payment receipt</span>
            <h2>{paymentReceiptOrder.id}</h2>
            <p>
              {paymentReceiptOrder.customerName} ·{" "}
              {paymentMethodLabel(paymentReceiptOrder.paymentMethod)}
            </p>
            {paymentReceiptLoading && (
              <div className="payment-receipt-message">Generating a secure receipt link…</div>
            )}
            {paymentReceiptError && (
              <div className="payment-receipt-message" role="alert">
                <strong>Receipt unavailable</strong>
                <span>{paymentReceiptError}</span>
                {paymentReceiptOrder.paymentProofPath && (
                  <Button
                    variant="secondary"
                    onClick={() => void viewPaymentReceipt(paymentReceiptOrder)}
                  >
                    Try Again
                  </Button>
                )}
              </div>
            )}
            {paymentReceiptUrl && (
              <>
                <img
                  className="payment-receipt-image"
                  src={paymentReceiptUrl}
                  alt={`Payment receipt for order ${paymentReceiptOrder.id}`}
                  onError={() => {
                    setPaymentReceiptUrl("")
                    setPaymentReceiptExpiresAt(null)
                    setPaymentReceiptError(
                      "The secure link expired or the receipt file is missing. Generate a new link and try again.",
                    )
                  }}
                />
                <a
                  className="payment-receipt-open"
                  href={paymentReceiptUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open image in a new tab
                </a>
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}
