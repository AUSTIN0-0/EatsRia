import { useEffect, useState } from "react"
import { CartItem, CheckoutData, CustomerProfile, Order, SavedAddress } from "../types"
import { apiRequest } from "../lib/backend"
import { paymentQrPublicUrl } from "../lib/paymentQr"
import {
  cartSignature,
  contactErrorMessage,
  isValidContact,
  paymentMethodLabel,
  sanitizeContact,
} from "../utils/helpers"
import { barangaysByCity, deliveryCities } from "../data/metroManilaLocations"
import { Button, Icon } from "./ui"

type DeliveryAddressFields = {
  houseNumber: string
  buildingName: string
  street: string
  barangay: string
  city: string
  province: string
  postalCode: string
}

const formatDeliveryAddress = (address: DeliveryAddressFields) =>
  [
    address.houseNumber,
    address.buildingName,
    address.street,
    address.barangay,
    [address.city, address.province, address.postalCode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ")

const readSavedBusinessSettings = (): Record<string, string | boolean> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem("eats-ria-admin-settings") || "{}")
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string | boolean] =>
          typeof entry[1] === "string" || typeof entry[1] === "boolean",
      ),
    )
  } catch {
    return {}
  }
}

export function Checkout({
  close,
  complete,
  openAddressSettings,
  items,
  profile,
  defaultAddress,
  preferredPayment,
  guest,
  guestSubmissionEnabled,
  guestAccessToken,
}: {
  close: () => void
  complete: (data: CheckoutData) => Promise<void>
  openAddressSettings: () => void
  items: CartItem[]
  profile: CustomerProfile
  defaultAddress?: SavedAddress
  preferredPayment: Order["paymentMethod"]
  guest: boolean
  guestSubmissionEnabled: boolean
  guestAccessToken: string
}) {
  const [step, setStep] = useState(1)
  const [orderSpeed, setOrderSpeed] = useState<"regular" | "rush">("regular")
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [businessSettings, setBusinessSettings] = useState(readSavedBusinessSettings)
  const [paymentSettingsError, setPaymentSettingsError] = useState("")
  const [paymentSettingsLoading, setPaymentSettingsLoading] = useState(true)
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddressFields>(() => ({
    houseNumber: defaultAddress?.house || "",
    buildingName: "",
    street: defaultAddress?.street || "",
    barangay: defaultAddress?.barangay || "",
    city: defaultAddress?.city || "",
    province: defaultAddress?.province || "",
    postalCode: defaultAddress?.postalCode || "",
  }))
  const [data, setData] = useState<CheckoutData>({
    customerName: guest ? "" : profile.fullName,
    contact: guest ? "" : profile.contact,
    email: guest ? "" : profile.email,
    address: !guest ? formatDeliveryAddress(deliveryAddress) : "",
    preferredDate: "",
    preferredTime: "",
    orderType: "REGULAR",
    paymentMethod:
      preferredPayment === "COD/COP" && defaultAddress?.city !== "Pateros"
        ? "GCash"
        : preferredPayment,
    deliveryCity: defaultAddress?.city || "",
    fulfillment: "Delivery",
    courier: "Grab",
    fulfillmentInfo: "",
    notes: "",
    celebrantName: "",
    celebrantAge: "",
    proofName: "",
    paymentProofData: "",
    checkoutRequestId: crypto.randomUUID(),
    guestAccessToken,
  })
  const update = <K extends keyof CheckoutData>(key: K, value: CheckoutData[K]) =>
    setData((current) => ({ ...current, [key]: value }))
  const updateDeliveryAddress = (field: keyof DeliveryAddressFields, value: string) => {
    const next = { ...deliveryAddress, [field]: value }
    if (field === "city") next.barangay = ""
    setDeliveryAddress(next)
    update("address", formatDeliveryAddress(next))
    update("deliveryCity", next.city)
    if (field === "city" && value !== "Pateros" && data.paymentMethod === "COD/COP") {
      update("paymentMethod", "GCash")
    }
  }
  const useSavedAddress = () => {
    if (!defaultAddress) return
    const savedDeliveryAddress: DeliveryAddressFields = {
      houseNumber: defaultAddress.house,
      buildingName: "",
      street: defaultAddress.street,
      barangay: defaultAddress.barangay,
      city: defaultAddress.city,
      province: defaultAddress.province,
      postalCode: defaultAddress.postalCode,
    }
    setDeliveryAddress(savedDeliveryAddress)
    update("address", formatDeliveryAddress(savedDeliveryAddress))
    update("deliveryCity", savedDeliveryAddress.city)
    if (savedDeliveryAddress.city !== "Pateros" && data.paymentMethod === "COD/COP") {
      update("paymentMethod", "GCash")
    }
  }
  useEffect(() => {
    let active = true
    void apiRequest<{ business?: Record<string, string | boolean> }>("/store")
      .then(({ business }) => {
        if (!active) return
        const settings = business && typeof business === "object" ? business : {}
        setBusinessSettings(settings)
        setPaymentSettingsError("")
      })
      .catch((error) => {
        if (!active) return
        setPaymentSettingsError(
          error instanceof Error
            ? error.message
            : "Current payment settings could not be loaded.",
        )
      })
      .finally(() => {
        if (active) setPaymentSettingsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])
  const itemsSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  // Disabled until Testing backend deployed AND rush API regression passes.
  const rushCheckoutReady = import.meta.env.VITE_EATS_RIA_RUSH_CHECKOUT_TESTING === "true"
  const rushFee = orderSpeed === "rush" ? 500 : 0
  const total = itemsSubtotal + rushFee
  const minOrderDate = (days: number) =>
    new Date(Date.now() + 8 * 60 * 60 * 1000 + days * 86400000).toISOString().slice(0, 10)
  const earliestAllowedDate = minOrderDate(orderSpeed === "rush" ? 3 : 7)
  const validSchedule = Boolean(data.preferredDate && data.preferredDate >= earliestAllowedDate)
  const validDeliveryAddress = Boolean(
    deliveryAddress.houseNumber.trim() &&
      deliveryAddress.street.trim() &&
      deliveryCities.some((city) => city === deliveryAddress.city) &&
      (barangaysByCity[deliveryAddress.city] || []).includes(deliveryAddress.barangay),
  )
  const formattedDeliveryAddress = [
    deliveryAddress.houseNumber.trim(),
    deliveryAddress.buildingName.trim(),
    deliveryAddress.street.trim(),
    deliveryAddress.barangay,
    deliveryAddress.city,
  ]
    .filter(Boolean)
    .join(", ")
  const codAvailable =
    businessSettings.cod === true &&
    businessSettings.paterosDelivery === true &&
    orderSpeed !== "rush" &&
    data.fulfillment === "Delivery" &&
    deliveryAddress.city === "Pateros"
  const paymentMethods: Order["paymentMethod"][] = codAvailable
    ? ["GCash", "Metrobank", "Maribank", "COD/COP"]
    : ["GCash", "Metrobank", "Maribank"]
  const qrPathKey =
    data.paymentMethod === "GCash"
      ? "gcashQrPath"
      : data.paymentMethod === "Metrobank"
        ? "metrobankQrPath"
        : data.paymentMethod === "Maribank"
          ? "maribankQrPath"
          : ""
  const paymentQrPath = qrPathKey ? String(businessSettings[qrPathKey] || "") : ""
  const paymentQrUrl = paymentQrPublicUrl(paymentQrPath)
  const canContinue =
    step === 1
      ? Boolean(data.customerName && isValidContact(data.contact) && data.email)
      : step === 2
        ? Boolean(validSchedule && data.preferredTime)
        : step === 3
            ? data.fulfillment !== "Delivery" || validDeliveryAddress
          : data.paymentMethod === "COD/COP"
            ? codAvailable
            : Boolean(data.paymentProofData)
  useEffect(() => {
    if (data.paymentMethod === "COD/COP" && !codAvailable) {
      update("paymentMethod", "GCash")
    }
  }, [codAvailable, data.paymentMethod])
  const submitOrder = async () => {
    if (submitting) return
    if (!validSchedule) {
      setSubmitError("Please select a date within the allowed booking period.")
      setStep(2)
      return
    }
    if (orderSpeed === "rush" && !rushCheckoutReady) {
      setSubmitError("Rush checkout is disabled until the Testing backend and fee checks pass.")
      return
    }
    if (data.paymentMethod === "COD/COP" && !codAvailable) {
      setSubmitError("Cash on Delivery is available for Pateros delivery orders only.")
      setStep(3)
      return
    }
    if (data.paymentMethod !== "COD/COP" && !data.paymentProofData) {
      setSubmitError(`Payment proof is required for ${paymentMethodLabel(data.paymentMethod)}.`)
      return
    }
    setSubmitting(true)
    setSubmitError("")
    try {
      const payload: CheckoutData = {
        ...data,
        orderType: orderSpeed === "rush" ? "RUSH" : "REGULAR",
      }
      await complete(
        payload.fulfillment === "Personal Pickup"
          ? { ...payload, fulfillmentInfo: "Pickup at EATS Ria", courier: "Not applicable" }
          : payload,
      )
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "The order could not be saved. Your checkout details are still here; please try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <div className="overlay">
      <div className="checkout-modal">
        <button className="modal-close" onClick={close}>
          <Icon name="close" />
        </button>
        <div className="checkout-progress">
          {[1, 2, 3, 4].map((n) => (
            <span className={step >= n ? "active" : ""} key={n}>
              <i>{step > n ? <Icon name="check" /> : n}</i>
              {["Customer", "Order details", "Delivery", "Payment"][n - 1]}
            </span>
          ))}
        </div>
        <div className="checkout-body">
          <div className="downpayment-notice" role="note">
            💖 Online checkout requests a non-refundable 10% downpayment, subject to Admin
            verification. Any unpaid balance appears in Order Tracking and must be paid before
            dispatch. COD/COP is exempt from advance payment but still needs Admin approval.
          </div>
          {guest && !guestSubmissionEnabled && (
            <div className="guest-checkout-notice" role="status">
              <strong>Guest checkout preview</strong>
              <span>
                You can complete every checkout step. Final submission stays disabled until the
                isolated EATS-Ria-Testing backend and migration have been deployed and verified.
              </span>
            </div>
          )}
          <span className="eyebrow">Step {step} of 4</span>
          <h2>
            {
              ["Tell us about you", "Order schedule", "Delivery or pickup?", "Choose payment"][
                step - 1
              ]
            }
          </h2>
          {step === 1 && (
            <div className="field-grid">
              <label className="full">
                Full name
                <input
                  value={data.customerName}
                  onChange={(event) => update("customerName", event.target.value)}
                  placeholder="Your full name"
                />
              </label>
              <label>
                Contact number
                <input
                  inputMode="numeric"
                  maxLength={11}
                  value={data.contact}
                  onChange={(event) => update("contact", sanitizeContact(event.target.value))}
                  placeholder="09XXXXXXXXX"
                />
                {data.contact && !isValidContact(data.contact) && (
                  <small className="field-error">{contactErrorMessage}</small>
                )}
              </label>
              <label>
                Email address
                <input
                  value={data.email}
                  onChange={(event) => update("email", event.target.value)}
                  type="email"
                  placeholder="you@email.com"
                />
              </label>
            </div>
          )}
          {step === 2 && (
            <div className="field-grid">
              <fieldset className="cakecraft-booking-speed cakecraft-lead-time-aligned full">
                <legend>Order lead time</legend>
                <div className="cakecraft-lead-time-choices">
                  <label>
                    <input
                      type="radio"
                      name="order-speed"
                      checked={orderSpeed === "regular"}
                      onChange={() => {
                        setOrderSpeed("regular")
                        if (data.preferredDate && data.preferredDate < minOrderDate(7))
                          update("preferredDate", "")
                      }}
                    />
                    <span>
                      Regular <small>At least 7 days ahead</small>
                    </span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="order-speed"
                      checked={orderSpeed === "rush"}
                      onChange={() => {
                        setOrderSpeed("rush")
                        if (data.preferredDate && data.preferredDate < minOrderDate(3))
                          update("preferredDate", "")
                      }}
                    />
                    <span>
                      Rush <small>At least 3 days ahead · +₱500</small>
                    </span>
                  </label>
                </div>
                <small className="cakecraft-lead-time-note">
                  {orderSpeed === "rush"
                    ? "Rush fee: ₱500 will be included in the server-validated order total."
                    : "Dates sooner than 7 days are disabled for regular orders."}
                </small>
              </fieldset>
              <label className="full cakecraft-schedule-field">
                Preferred date
                <input
                  value={data.preferredDate}
                  min={earliestAllowedDate}
                  onChange={(event) => update("preferredDate", event.target.value)}
                  type="date"
                />
                <small>Earliest available: {earliestAllowedDate}</small>
              </label>
              <label className="full cakecraft-schedule-field">
                Preferred time
                <input
                  value={data.preferredTime}
                  onChange={(event) => update("preferredTime", event.target.value)}
                  type="time"
                />
              </label>
              <label className="full">
                Special instructions
                <textarea
                  rows={3}
                  value={data.notes}
                  onChange={(event) => update("notes", event.target.value)}
                  placeholder="Cake message, allergies, or order notes"
                />
              </label>
              <label>
                Celebrant name <small>Optional</small>
                <input
                  value={data.celebrantName || ""}
                  onChange={(event) => update("celebrantName", event.target.value)}
                  placeholder="Name for the celebration"
                />
              </label>
              <label>
                Celebrant age <small>Optional</small>
                <input
                  inputMode="numeric"
                  value={data.celebrantAge || ""}
                  onChange={(event) =>
                    update("celebrantAge", event.target.value.replace(/\D/g, "").slice(0, 3))
                  }
                  placeholder="Age"
                />
              </label>
            </div>
          )}
          {step === 3 && (
            <div className="field-grid">
              <label className="full">
                Fulfillment
                <select
                  value={
                    data.fulfillment === "Personal Pickup"
                      ? "Pickup"
                      : data.courier === "EATS Ria Delivery"
                        ? "EATS Ria Delivery"
                        : "Other Courier"
                  }
                  onChange={(event) => {
                    const choice = event.target.value
                    if (choice === "Pickup") {
                      update("fulfillment", "Personal Pickup")
                      update("deliveryCity", "")
                      update("courier", "Not applicable")
                      update("fulfillmentInfo", "Pickup at EATS Ria")
                    } else {
                      update("fulfillment", "Delivery")
                      update("deliveryCity", deliveryAddress.city)
                      if (
                        data.paymentMethod === "COD/COP" &&
                        deliveryAddress.city !== "Pateros"
                      ) {
                        update("paymentMethod", "GCash")
                      }
                      if (data.fulfillmentInfo === "Pickup at EATS Ria")
                        update("fulfillmentInfo", "")
                      update(
                        "courier",
                        choice === "EATS Ria Delivery"
                          ? "EATS Ria Delivery"
                          : data.courier === "Not applicable" ||
                              data.courier === "EATS Ria Delivery"
                            ? "Grab"
                            : data.courier,
                      )
                    }
                  }}
                >
                  <option value="Pickup">Pickup</option>
                  <option value="EATS Ria Delivery">EATS Ria Delivery</option>
                  <option value="Other Courier">Other supported courier</option>
                </select>
              </label>
              {data.fulfillment === "Delivery" && data.courier !== "EATS Ria Delivery" && (
                <fieldset className="courier-options full">
                  <legend>Choose another courier</legend>
                  {(["Grab", "inDrive", "Lalamove", "JoyRide"] as const).map((courier) => (
                    <label key={courier}>
                      <input
                        type="radio"
                        checked={data.courier === courier}
                        onChange={() => update("courier", courier)}
                      />
                      {courier}
                    </label>
                  ))}
                </fieldset>
              )}
              {data.fulfillment === "Delivery" && (
                <fieldset className="signup-section signup-address checkout-delivery-address full">
                  <legend>Delivery address</legend>
                  <div className="checkout-saved-address-action">
                    <Button
                      variant="secondary"
                      disabled={!defaultAddress}
                      onClick={useSavedAddress}
                    >
                      Use my current address
                    </Button>
                    <Button variant="ghost" onClick={openAddressSettings}>
                      {defaultAddress ? "Edit saved address" : "Add a delivery address"}
                    </Button>
                    <small>
                      {defaultAddress
                        ? "Or update your saved address in your account."
                        : "Add an address to your account to use it at checkout."}
                    </small>
                  </div>
                  <div className="signup-field-grid signup-address-grid">
                    <label>
                      House Number <span className="required-mark" aria-label="Required">*</span>
                      <input
                        required
                        value={deliveryAddress.houseNumber}
                        onChange={(event) => updateDeliveryAddress("houseNumber", event.target.value)}
                        placeholder="House number"
                      />
                    </label>
                    <label>
                      Building Name or Number <small>Optional</small>
                      <input
                        value={deliveryAddress.buildingName}
                        onChange={(event) => updateDeliveryAddress("buildingName", event.target.value)}
                        placeholder="Building name or number"
                      />
                    </label>
                    <label className="signup-street-field">
                      Street <span className="required-mark" aria-label="Required">*</span>
                      <input
                        required
                        value={deliveryAddress.street}
                        onChange={(event) => updateDeliveryAddress("street", event.target.value)}
                        placeholder="Street"
                      />
                    </label>
                    <label>
                      City <span className="required-mark" aria-label="Required">*</span>
                      <select
                        required
                        value={deliveryAddress.city}
                        onChange={(event) => updateDeliveryAddress("city", event.target.value)}
                      >
                        <option value="">Select city</option>
                        {deliveryCities.map((cityOption) => (
                          <option key={cityOption} value={cityOption}>{cityOption}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Barangay <span className="required-mark" aria-label="Required">*</span>
                      <select
                        required
                        value={deliveryAddress.barangay}
                        onChange={(event) => updateDeliveryAddress("barangay", event.target.value)}
                        disabled={!deliveryAddress.city}
                      >
                        <option value="">Select barangay</option>
                        {(barangaysByCity[deliveryAddress.city] || []).map((barangayOption) => (
                          <option key={barangayOption} value={barangayOption}>{barangayOption}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="checkout-address-preview">
                    <span>Formatted delivery address</span>
                    <p>
                      {formattedDeliveryAddress ||
                        "Your delivery address will appear here as you complete the fields."}
                    </p>
                  </div>
                </fieldset>
              )}
              {data.fulfillment === "Delivery" ? (
                <label className="full">
                  Delivery information <small>Optional landmark or rider instructions</small>
                  <input
                    value={data.fulfillmentInfo}
                    onChange={(event) => update("fulfillmentInfo", event.target.value)}
                    placeholder="Landmark or delivery instructions"
                  />
                </label>
              ) : (
                <div className="cakecraft-pickup-location full" role="status">
                  <strong>Personal pickup at EATS Ria</strong>
                  <span>
                    No delivery address or additional pickup information required. Please collect
                    your order at the agreed date and time. Confirm the shop address with EATS Ria
                    before visiting.
                  </span>
                </div>
              )}
              <p className="courier-note full">
                {String(
                  businessSettings.deliveryNotes ||
                    "Book your own courier; the fee is shouldered by the client. Recommended vehicle: Car.",
                )}{" "}
                Motorbike pickup is not recommended because heat and road conditions may affect
                cakes. We will not be liable for any damages incurred during/upon delivery. Free
                delivery within Pateros Area.
              </p>
            </div>
          )}
          {step === 4 && (
            <div className="payment-options">
              {paymentSettingsLoading && (
                <p className="payment-settings-status" role="status">
                  Loading the latest payment instructions…
                </p>
              )}
              {paymentSettingsError && (
                <p className="payment-settings-error" role="alert">
                  Payment settings could not be refreshed: {paymentSettingsError}
                </p>
              )}
              <div className="payment-method-options">
                {paymentMethods.map((x) => (
                  <label
                    key={x}
                    className={data.paymentMethod === x ? "is-selected" : undefined}
                  >
                    <input
                      type="radio"
                      name="payment"
                      checked={data.paymentMethod === x}
                      onChange={() => update("paymentMethod", x)}
                    />
                    <span>
                      <strong>
                        {x === "COD/COP" ? "Cash on Delivery" : paymentMethodLabel(x)}
                      </strong>
                      <small>
                        {x === "COD/COP"
                          ? "Available for delivery orders in Pateros only"
                          : "Payment proof required before checkout"}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
              <div className="payment-instructions">
                <span>Selected Payment Method</span>
                <strong>
                  {data.paymentMethod === "COD/COP"
                    ? "Cash on Delivery"
                    : paymentMethodLabel(data.paymentMethod)}
                </strong>
                <p>
                  {data.paymentMethod === "GCash"
                    ? `Send payment to GCash ${String(businessSettings.gcash || "09177135623")}.`
                    : data.paymentMethod === "Maribank"
                      ? `Send payment to Maribank ${String(businessSettings.maribank || "15147236084")}.`
                      : data.paymentMethod === "Metrobank"
                        ? String(
                            businessSettings.metrobank ||
                              "Contact EATS Ria to confirm the current Metrobank account destination before transferring.",
                          )
                        : "Cash on Delivery is available for eligible Pateros delivery orders."}
                </p>
                {data.paymentMethod !== "COD/COP" && (
                  <div className="payment-qr-panel">
                    <span>QR Ph · {data.paymentMethod}</span>
                    {paymentQrUrl ? (
                      <img
                        src={paymentQrUrl}
                        alt={`${data.paymentMethod} QR Ph payment code`}
                      />
                    ) : (
                      <p>
                        No QR code has been uploaded for this payment method. Please contact
                        EATS Ria before sending payment.
                      </p>
                    )}
                  </div>
                )}
                <b>
                  {data.paymentMethod === "COD/COP"
                    ? "Downpayment: ₱0 (COD/COP exempt)"
                    : `Requested 10% downpayment: ₱${(Math.ceil(total * 10) / 100).toLocaleString()}`}
                </b>
                {rushFee > 0 && (
                  <small>Rush service fee: ₱500 (included in validated order total)</small>
                )}
                <small>
                  Order total: ₱{total.toLocaleString()}. Online payment requires admin
                  verification; COD/COP requires admin order approval. No order is confirmed
                  automatically.
                </small>
              </div>
              <label className="upload">
                <Icon name="upload" />
                <span>
                  {data.paymentMethod === "COD/COP"
                    ? "Optional payment proof"
                    : "Upload proof of payment"}
                  <small>JPG or PNG · up to 2 MB</small>
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    if (!["image/jpeg", "image/png"].includes(file.type)) {
                      update("proofName", "")
                      update("paymentProofData", "")
                      setSubmitError("Payment proof must be a JPG or PNG image.")
                      event.target.value = ""
                      return
                    }
                    if (file.size > 2 * 1024 * 1024) {
                      update("proofName", "")
                      update("paymentProofData", "")
                      setSubmitError("Payment proof must be 2 MB or smaller.")
                      event.target.value = ""
                      return
                    }
                    const reader = new FileReader()
                    reader.onload = () => {
                      update("proofName", file.name)
                      update("paymentProofData", String(reader.result))
                      setSubmitError("")
                    }
                    reader.onerror = () => {
                      update("proofName", "")
                      update("paymentProofData", "")
                      setSubmitError(
                        "Payment proof could not be read. Please choose another image.",
                      )
                    }
                    reader.readAsDataURL(file)
                  }}
                />
              </label>
              {data.proofName && (
                <div className="payment-proof-preview">
                  <img src={data.paymentProofData} alt="Selected payment receipt preview" />
                  <span>
                    <strong>Receipt ready to upload</strong>
                    <small>{data.proofName}</small>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      update("proofName", "")
                      update("paymentProofData", "")
                    }}
                  >
                    Remove
                  </button>
                </div>
              )}
              {data.paymentMethod === "COD/COP" && !data.proofName && (
                <p className="courier-note">No payment proof required — Cash on Delivery.</p>
              )}
              <div className="checkout-order-summary">
                <div className="checkout-order-items">
                  {items.map((item, index) => (
                    <article key={`${cartSignature(item)}-${index}`}>
                      <div>
                        <strong>{item.name}</strong>
                        <small>
                          {item.flavor} · {item.size} · {item.design || "Standard design"}
                        </small>
                        {Boolean(item.customizationFee) && (
                          <small>
                            Customization included: ₱
                            {Number(item.customizationFee).toLocaleString()}
                          </small>
                        )}
                      </div>
                      <span>
                        {item.quantity} × ₱{item.price.toLocaleString()}
                      </span>
                      <b>₱{(item.quantity * item.price).toLocaleString()}</b>
                    </article>
                  ))}
                </div>
                {rushFee > 0 && (
                  <div className="cakecraft-rush-fee-row">
                    <span>Rush order fee</span>
                    <strong>+ ₱500</strong>
                  </div>
                )}
                <div className="checkout-order-total">
                  <span>
                    {items.length} product selection
                    {items.length === 1 ? "" : "s"}
                  </span>
                  <strong>Total ₱{total.toLocaleString()}</strong>
                </div>
              </div>
            </div>
          )}
          {submitError && (
            <div className="checkout-submit-error" role="alert">
              <strong>We could not place your order.</strong>
              <span>{submitError}</span>
              <small>Your cart and checkout details have been preserved.</small>
            </div>
          )}
          <div className="checkout-actions">
            {step > 1 && (
              <Button variant="ghost" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            )}
            <Button
              disabled={
                !canContinue ||
                submitting ||
                (orderSpeed === "rush" && step === 4 && !rushCheckoutReady) ||
                (guest && step === 4 && !guestSubmissionEnabled)
              }
              onClick={() => (step < 4 ? setStep(step + 1) : void submitOrder())}
            >
              {step < 4
                ? "Continue"
                : submitting
                  ? "Saving order…"
                  : orderSpeed === "rush" && !rushCheckoutReady
                    ? "Rush checkout pending Testing verification"
                    : guest && !guestSubmissionEnabled
                      ? "Guest submission pending testing"
                      : submitError
                        ? "Retry place order"
                        : "Place order"}
              <Icon name="arrow" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
