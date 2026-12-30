import { useState, useEffect } from "react"
import { apiRequest, changePassword } from "../lib/backend"
import {
  CartItem,
  CustomerProfile,
  Order,
  Page,
  ProfileSection,
  Review,
  SavedAddress,
} from "../types"
import {
  contactErrorMessage,
  isValidContact,
  normalizePaymentMethod,
  orderDateTimeLabel,
  paymentSummaryLabel,
  safeProductImage,
  sanitizeContact,
} from "../utils/helpers"
import { Button, Icon } from "../components/ui"

export function AccountPage({
  setPage,
  orders,
  setActiveOrder,
  requestCancel,
  section,
  setSection,
  onReturnToCheckout,
  profile,
  setProfile,
  addresses,
  setAddresses,
  paymentPreference,
  setPaymentPreference,
  notifications,
  setNotifications,
  logout,
  viewReceipt,
}: {
  setPage: (p: Page) => void
  orders: Order[]
  setActiveOrder: (id: string) => void
  requestCancel: (id: string) => void
  section: ProfileSection
  setSection: (section: ProfileSection) => void
  onReturnToCheckout?: () => void
  profile: CustomerProfile
  setProfile: (profile: CustomerProfile) => void
  addresses: SavedAddress[]
  setAddresses: React.Dispatch<React.SetStateAction<SavedAddress[]>>
  paymentPreference: Order["paymentMethod"]
  setPaymentPreference: (method: Order["paymentMethod"]) => void
  notifications: boolean
  setNotifications: (enabled: boolean) => void
  logout: () => void
  viewReceipt: (order: Order) => void
}) {
  const [profileDraft, setProfileDraft] = useState(profile)
  const [editingProfile, setEditingProfile] = useState(false)
  const [profileError, setProfileError] = useState("")
  const emptyAddress: Omit<SavedAddress, "id" | "isDefault"> = {
    fullName: profile.fullName,
    contact: profile.contact,
    house: "",
    street: "",
    barangay: "",
    city: "",
    province: "",
    postalCode: "",
    notes: "",
  }
  const [addressDraft, setAddressDraft] = useState(emptyAddress)
  const [editingAddress, setEditingAddress] = useState<number | null>(null)
  const [showAddressForm, setShowAddressForm] = useState(false)
  const [passwordSaved, setPasswordSaved] = useState(false)
  const [passwordError, setPasswordError] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmNewPassword, setConfirmNewPassword] = useState("")
  const [purchaseReviews, setPurchaseReviews] = useState<Review[]>([])
  const [purchaseReviewsLoading, setPurchaseReviewsLoading] = useState(true)
  const [purchaseReviewsError, setPurchaseReviewsError] = useState("")
  const [reviewTarget, setReviewTarget] = useState<{
    orderId: string
    item: CartItem
    existingReview?: Review
  } | null>(null)
  const [purchaseReviewRating, setPurchaseReviewRating] = useState(5)
  const [purchaseReviewText, setPurchaseReviewText] = useState("")
  const [purchaseReviewPhoto, setPurchaseReviewPhoto] = useState("")
  const [purchaseReviewAnonymous, setPurchaseReviewAnonymous] = useState(false)
  const [purchaseReviewMessage, setPurchaseReviewMessage] = useState("")
  const [purchaseReviewSaving, setPurchaseReviewSaving] = useState(false)
  const anonymousReviewTestingEnabled =
    import.meta.env.VITE_EATS_RIA_ANONYMOUS_REVIEWS_TESTING === "true"
  useEffect(() => {
    void apiRequest<{ reviews: Review[] }>("/account/reviews")
      .then((result) => {
        setPurchaseReviews(result.reviews)
        setPurchaseReviewsError("")
      })
      .catch((error) =>
        setPurchaseReviewsError(
          error instanceof Error ? error.message : "Reviews could not be loaded.",
        ),
      )
      .finally(() => setPurchaseReviewsLoading(false))
  }, [])
  useEffect(() => {
    if (!passwordSaved) return
    const timer = window.setTimeout(() => setPasswordSaved(false), 2800)
    return () => window.clearTimeout(timer)
  }, [passwordSaved])
  const safeOrders = Array.isArray(orders)
    ? orders.map((order) => ({
        ...order,
        paymentMethod: normalizePaymentMethod(String(order.paymentMethod)),
      }))
    : []
  const currentOrders = safeOrders.filter(
    (order) => !["COMPLETED", "CANCELLED"].includes(order.status),
  )
  const completed = safeOrders.filter((order) => order.status === "COMPLETED").length
  const cancelled = safeOrders.filter((order) => order.status === "CANCELLED").length
  const openTracking = (id: string) => {
    setActiveOrder(id)
    setPage("track")
  }
  const openPurchaseReview = (orderId: string, item: CartItem) => {
    const existingReview = purchaseReviews.find(
      (review) => Number(review.productId) === Number(item.id),
    )
    setReviewTarget({
      orderId: existingReview?.orderId || orderId,
      item,
      existingReview,
    })
    setPurchaseReviewRating(existingReview?.rating || 5)
    setPurchaseReviewText(existingReview?.text || "")
    setPurchaseReviewPhoto(existingReview?.photo || "")
    setPurchaseReviewAnonymous(false)
    setPurchaseReviewMessage("")
  }
  const submitPurchaseReview = async () => {
    if (!reviewTarget || !purchaseReviewText.trim()) {
      setPurchaseReviewMessage("A star rating and written review are required.")
      return
    }
    if (purchaseReviewAnonymous && !anonymousReviewTestingEnabled) {
      setPurchaseReviewMessage(
        "Anonymous review submission is available only in the isolated testing environment. Uncheck it to submit a named review in production.",
      )
      return
    }
    try {
      setPurchaseReviewSaving(true)
      setPurchaseReviewMessage("")
      const result = await apiRequest<{ review: Review }>(`/reviews/${reviewTarget.item.id}`, {
        method: "POST",
        body: JSON.stringify({
          rating: purchaseReviewRating,
          text: purchaseReviewText,
          photo: purchaseReviewPhoto,
          orderId: reviewTarget.orderId,
          anonymous: purchaseReviewAnonymous,
        }),
      })
      setPurchaseReviews((current) => [result.review, ...current])
      localStorage.setItem("eats-ria-reviews-updated", String(Date.now()))
      try {
        const refreshed = await apiRequest<{ reviews: Review[] }>("/account/reviews")
        setPurchaseReviews(refreshed.reviews)
        setPurchaseReviewsError("")
        setPurchaseReviewMessage("Review submitted successfully.")
      } catch {
        setPurchaseReviewMessage(
          "Review saved successfully. Your review history will refresh shortly.",
        )
      }
      window.setTimeout(() => setReviewTarget(null), 900)
    } catch (error) {
      setPurchaseReviewMessage(
        error instanceof Error ? error.message : "Your review could not be saved.",
      )
    } finally {
      setPurchaseReviewSaving(false)
    }
  }
  const purchaseReviewActions = (order: Order) =>
    order.isHistorical
      ? null
      : order.items.map((item, index) => {
          const submitted = purchaseReviews.some(
            (review) => Number(review.productId) === Number(item.id),
          )
          const eligible = order.status === "COMPLETED"
          if (!eligible || purchaseReviewsLoading) return null
          return (
            <button
              key={`${item.id}-${index}`}
              onClick={() => openPurchaseReview(order.id, item)}
              aria-label={`${submitted ? "View review for" : "Add review for"} ${item.name}`}
            >
              {submitted ? "View My Review" : "Add Review"}
            </button>
          )
        })
  const purchaseReviewModal = reviewTarget && (
    <div className="overlay purchase-review-overlay">
      <section className="purchase-review-modal">
        <button
          className="modal-close"
          onClick={() => setReviewTarget(null)}
          aria-label="Close review form"
        >
          <Icon name="close" />
        </button>
        <span className="eyebrow">Verified purchase</span>
        <h2>{reviewTarget.existingReview ? "My Review" : "Write a Review"}</h2>
        <div className="purchase-review-product">
          <img src={safeProductImage(reviewTarget.item.image)} alt={reviewTarget.item.name} />
          <div>
            <small>Order {reviewTarget.orderId}</small>
            <small>Verified purchased item</small>
          </div>
        </div>
        {reviewTarget.existingReview ? (
          <>
            <div
              className="purchase-review-stars"
              aria-label={`${purchaseReviewRating} star rating`}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <span className={value <= purchaseReviewRating ? "active" : ""} key={value}>
                  <Icon name="star" />
                </span>
              ))}
            </div>
            <p>{purchaseReviewText}</p>
            {purchaseReviewPhoto && (
              <img
                className="purchase-review-photo"
                src={purchaseReviewPhoto}
                alt={`Review of ${reviewTarget.item.name}`}
              />
            )}
          </>
        ) : (
          <>
            <fieldset className="purchase-review-stars">
              <legend>Required star rating</legend>
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  type="button"
                  className={value <= purchaseReviewRating ? "active" : ""}
                  onClick={() => setPurchaseReviewRating(value)}
                  aria-label={`${value} star rating`}
                  key={value}
                >
                  <Icon name="star" />
                </button>
              ))}
            </fieldset>
            <label>
              Written review
              <textarea
                rows={5}
                required
                value={purchaseReviewText}
                onChange={(event) => setPurchaseReviewText(event.target.value)}
                placeholder="Share your experience with this product..."
              />
            </label>
            <label className="upload">
              <Icon name="upload" />
              <span>
                Optional cake photo
                <small>JPG or PNG · up to 2 MB</small>
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  if (!["image/jpeg", "image/png"].includes(file.type)) {
                    setPurchaseReviewMessage("Review photos must be JPG or PNG files.")
                    event.target.value = ""
                    return
                  }
                  if (file.size > 2 * 1024 * 1024) {
                    setPurchaseReviewMessage("Review photos must be 2 MB or smaller.")
                    event.target.value = ""
                    return
                  }
                  const reader = new FileReader()
                  reader.onload = () => {
                    setPurchaseReviewPhoto(String(reader.result))
                    setPurchaseReviewMessage("")
                  }
                  reader.readAsDataURL(file)
                }}
              />
            </label>
            <label className="anonymous-review-option">
              <input
                type="checkbox"
                checked={purchaseReviewAnonymous}
                onChange={(event) => {
                  setPurchaseReviewAnonymous(event.target.checked)
                  setPurchaseReviewMessage("")
                }}
              />
              <span>
                Display as Anonymous
                <small>
                  {anonymousReviewTestingEnabled
                    ? "Your public name will be masked while ownership remains private."
                    : "Available only in the isolated testing environment."}
                </small>
              </span>
            </label>
            <p className="review-moderation-note">
              Reviews stay associated with the verified purchase internally and remain subject to
              moderation.
            </p>
          </>
        )}
        {purchaseReviewMessage && <p className="review-message">{purchaseReviewMessage}</p>}
        <div className="purchase-review-actions">
          <Button variant="secondary" onClick={() => setReviewTarget(null)}>
            {reviewTarget.existingReview ? "Close" : "Cancel"}
          </Button>
          {!reviewTarget.existingReview && (
            <Button disabled={purchaseReviewSaving} onClick={() => void submitPurchaseReview()}>
              {purchaseReviewSaving ? "Submitting…" : "Submit Review"}
            </Button>
          )}
        </div>
      </section>
    </div>
  )
  const savePassword = async () => {
    setPasswordError("")
    if (!newPassword || newPassword !== confirmNewPassword) {
      setPasswordError(
        !newPassword ? "Please enter a new password." : "New passwords do not match.",
      )
      return
    }
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmNewPassword("")
      setPasswordSaved(true)
    } catch (error) {
      setPasswordError(error instanceof Error ? error.message : "Password could not be changed.")
    }
  }
  const saveProfileChanges = async () => {
    if (!profileDraft.fullName.trim()) {
      setProfileError("Please enter your full name.")
      return
    }
    if (!isValidContact(profileDraft.contact)) {
      setProfileError(contactErrorMessage)
      return
    }
    setProfileError("")
    try {
      await apiRequest("/account/profile", {
        method: "PUT",
        body: JSON.stringify({
          fullName: profileDraft.fullName,
          contact: profileDraft.contact,
          photo: profileDraft.photo,
        }),
      })
      setProfile({ ...profileDraft, email: profile.email })
      setEditingProfile(false)
    } catch (error) {
      setProfileError(
        error instanceof Error ? error.message : "Profile could not be saved. Please try again.",
      )
    }
  }
  const profileNav = (
    <nav className="customer-profile-nav">
      <button className="profile-home-button" onClick={() => setPage("home")}>
        ← Home
      </button>
      {(
        [
          ["My Profile", "profile"],
          ["Purchases", "orders"],
          ["Saved Addresses", "addresses"],
          ["Payment Information", "payments"],
          ["Account Settings", "settings"],
        ] as [string, ProfileSection][]
      ).map(([label, value]) => (
        <button
          className={section === value ? "active" : ""}
          key={value}
          onClick={() => setSection(value)}
        >
          {label}
        </button>
      ))}
    </nav>
  )
  if (section === "profile") {
    return (
      <main className="page-main customer-profile-page">
        {profileNav}
        <section className="profile-content-card">
          <div className="profile-card-heading">
            <div className="editable-avatar">
              {profileDraft.photo ? (
                <img src={safeProductImage(profileDraft.photo)} alt="Customer profile" />
              ) : (
                <div
                  role="img"
                  aria-label="Default profile avatar"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    background: "#F9D9E4",
                    color: "#A34568",
                    fontSize: 36,
                    fontWeight: 700,
                  }}
                >
                  {String(profileDraft.fullName || profile.email || "C")
                    .trim()
                    .charAt(0)
                    .toUpperCase()}
                </div>
              )}
              {editingProfile && (
                <label>
                  Change photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (!file) return
                      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
                        setProfileError("Please select a JPG, PNG, or WebP image.")
                        event.target.value = ""
                        return
                      }
                      if (file.size > 2 * 1024 * 1024) {
                        setProfileError("Photo must be 2 MB or smaller.")
                        event.target.value = ""
                        return
                      }
                      const reader = new FileReader()
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setProfileDraft((current) => ({
                            ...current,
                            photo: String(reader.result),
                          }))
                          setProfileError("")
                        }
                      }
                      reader.onerror = () => {
                        setProfileError("Photo could not be loaded.")
                      }
                      reader.readAsDataURL(file)
                    }}
                  />
                </label>
              )}
            </div>
            <div>
              <span className="eyebrow">Customer profile</span>
              <h1>My Profile</h1>
              <p>Keep your contact information up to date for easier ordering.</p>
              {editingProfile && profileDraft.photo && (
                <button
                  type="button"
                  style={{
                    marginTop: 12,
                    padding: "9px 16px",
                    border: "1px solid #EAB4C6",
                    borderRadius: 999,
                    background: "#FFF4F7",
                    color: "#A34568",
                    cursor: "pointer",
                    fontWeight: 600,
                  }}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Remove your profile photo? Click Save changes to confirm the update.",
                      )
                    ) {
                      setProfileDraft((current) => ({
                        ...current,
                        photo: "",
                      }))
                      setProfileError("")
                    }
                  }}
                >
                  Remove Photo
                </button>
              )}
            </div>
          </div>
          <div className="profile-form">
            <label>
              Full Name
              <input
                disabled={!editingProfile}
                value={profileDraft.fullName}
                onChange={(event) =>
                  setProfileDraft({
                    ...profileDraft,
                    fullName: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Email
              <input disabled type="email" value={profile.email} />
            </label>
            <label>
              Contact Number
              <input
                disabled={!editingProfile}
                inputMode="numeric"
                maxLength={11}
                value={profileDraft.contact}
                onChange={(event) =>
                  setProfileDraft({
                    ...profileDraft,
                    contact: sanitizeContact(event.target.value),
                  })
                }
              />
            </label>
          </div>
          {profileError && <p className="auth-error">{profileError}</p>}
          <div className="profile-form-actions">
            <Button variant="secondary" onClick={() => setEditingProfile(true)}>
              Edit profile
            </Button>
            <Button disabled={!editingProfile} onClick={saveProfileChanges}>
              Save changes
            </Button>
          </div>
        </section>
        <section className="profile-content-card profile-purchases">
          <div className="profile-section-heading">
            <div>
              <span className="eyebrow">Your orders</span>
              <h1>Purchases</h1>
            </div>
            <Button variant="secondary" onClick={() => setSection("orders")}>
              View all purchases
            </Button>
          </div>
          {safeOrders.length === 0 ? (
            <div className="empty-account-orders">
              <Icon name="bag" />
              <p>Your purchases will appear here after checkout.</p>
            </div>
          ) : (
            safeOrders.slice(0, 3).map((order) => (
              <article className="account-order-row" key={order.id}>
                <img src={safeProductImage(order.items[0]?.image)} alt={order.items[0]?.name} />
                <div>
                  <span>{order.id}</span>
                  <strong>{order.items.map((item) => item.name).join(", ")}</strong>
                  <small>
                    Qty {order.items.reduce((sum, item) => sum + item.quantity, 0)} ·{" "}
                    {paymentSummaryLabel(order)} · {orderDateTimeLabel(order)}
                  </small>
                </div>
                <span className={`status-pill ${order.status === "CANCELLED" ? "cancelled" : ""}`}>
                  {order.status}
                </span>
                <strong>₱{order.total.toLocaleString()}</strong>
                <div className="account-order-actions">
                  <button onClick={() => openTracking(order.id)}>Track My Order</button>
                </div>
              </article>
            ))
          )}
        </section>
      </main>
    )
  }
  if (section === "addresses") {
    const saveAddress = () => {
      if (!isValidContact(addressDraft.contact)) {
        setProfileError(contactErrorMessage)
        return
      }
      setProfileError("")
      if (editingAddress)
        setAddresses((current) =>
          current.map((address) =>
            address.id === editingAddress ? { ...address, ...addressDraft } : address,
          ),
        )
      else
        setAddresses((current) => [
          ...current,
          { ...addressDraft, id: Date.now(), isDefault: current.length === 0 },
        ])
      setAddressDraft(emptyAddress)
      setEditingAddress(null)
      setShowAddressForm(false)
    }
    return (
      <main className="page-main customer-profile-page">
        {profileNav}
        <section className="profile-content-card">
          <div className="profile-section-heading">
            <div>
              <span className="eyebrow">Delivery details</span>
              <h1>Saved Addresses</h1>
            </div>
            <div className="profile-section-heading-actions">
              {onReturnToCheckout && (
                <Button variant="ghost" onClick={onReturnToCheckout}>
                  Continue checkout
                </Button>
              )}
              <Button onClick={() => setShowAddressForm(true)}>Add address</Button>
            </div>
          </div>
          {showAddressForm && (
            <div className="address-form">
              {(Object.keys(addressDraft) as (keyof typeof addressDraft)[]).map((key) => (
                <label key={key}>
                  {key.replace(/([A-Z])/g, " $1")}
                  <input
                    inputMode={key === "contact" ? "numeric" : undefined}
                    maxLength={key === "contact" ? 11 : undefined}
                    value={addressDraft[key]}
                    onChange={(event) =>
                      setAddressDraft({
                        ...addressDraft,
                        [key]:
                          key === "contact"
                            ? sanitizeContact(event.target.value)
                            : event.target.value,
                      })
                    }
                  />
                </label>
              ))}
              <div>
                <Button onClick={saveAddress}>Save address</Button>
                <Button variant="ghost" onClick={() => setShowAddressForm(false)}>
                  Cancel
                </Button>
              </div>
              {profileError && <p className="auth-error">{profileError}</p>}
            </div>
          )}
          <div className="saved-address-list">
            {addresses.map((address) => (
              <article key={address.id}>
                <span>
                  <Icon name="truck" />
                </span>
                <div>
                  <strong>
                    {address.fullName} {address.isDefault && <i>Default</i>}
                  </strong>
                  <p>
                    {address.house} {address.street}, {address.barangay}, {address.city},{" "}
                    {address.province} {address.postalCode}
                  </p>
                  <small>
                    {address.contact} · {address.notes}
                  </small>
                </div>
                <div>
                  <button
                    onClick={() => {
                      const { id, isDefault, ...draft } = address
                      setAddressDraft(draft)
                      setEditingAddress(id)
                      setShowAddressForm(true)
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() =>
                      setAddresses((current) =>
                        current.map((item) => ({
                          ...item,
                          isDefault: item.id === address.id,
                        })),
                      )
                    }
                  >
                    Set default
                  </button>
                  <button
                    onClick={() =>
                      setAddresses((current) => current.filter((item) => item.id !== address.id))
                    }
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    )
  }
  if (section === "payments") {
    return (
      <main className="page-main customer-profile-page">
        {profileNav}
        <section className="profile-content-card">
          <span className="eyebrow">Safe payment preferences</span>
          <h1>Payment Information</h1>
          <p>
            Choose the method you prefer at checkout. Sensitive account numbers are never stored
            here.
          </p>
          <div className="payment-preferences">
            {(["GCash", "Metrobank", "Maribank", "COD/COP"] as const).map((method) => (
              <label className={paymentPreference === method ? "active" : ""} key={method}>
                <input
                  type="radio"
                  checked={paymentPreference === method}
                  onChange={() => setPaymentPreference(method)}
                />
                <span>
                  <strong>{method}</strong>
                  <small>
                    {method === "COD/COP"
                      ? "Available for eligible Pateros orders"
                      : "Payment proof is requested during checkout"}
                  </small>
                </span>
              </label>
            ))}
          </div>
          <div className="business-payment-note">
            <strong>Payment destinations</strong>
            <span>GCash / Paymaya: 09177135623</span>
            <span>Maribank: 15147236084</span>
            <span>Metrobank instructions are confirmed with the customer before payment.</span>
          </div>
        </section>
      </main>
    )
  }
  if (section === "settings") {
    return (
      <main className="page-main customer-profile-page">
        {profileNav}
        <section className="profile-content-card">
          <span className="eyebrow">Account preferences</span>
          <h1>Account Settings</h1>
          <div className="settings-form">
            <label>
              Email / Account Information
              <input value={profile.email} disabled />
            </label>
            <label>
              Current Password
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </label>
            <label>
              New Password
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </label>
            <label>
              Confirm New Password
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
              />
            </label>
            <label className="notification-toggle">
              <input
                type="checkbox"
                checked={notifications}
                onChange={(event) => setNotifications(event.target.checked)}
              />{" "}
              Receive order and payment notifications
            </label>
            <div>
              <Button onClick={savePassword}>Save settings</Button>
              <Button variant="ghost" onClick={logout}>
                Logout
              </Button>
            </div>
            {passwordError && <p className="auth-error">{passwordError}</p>}
            {passwordSaved && (
              <p className="settings-success">
                Your password and account settings have been saved.
              </p>
            )}
          </div>
        </section>
      </main>
    )
  }
  return (
    <main className="page-main account-page">
      {profileNav}
      <div className="dashboard-heading">
        <div>
          <span className="eyebrow">Welcome back</span>
          <h1>Good day, {profile.fullName.split(" ")[0] || "Customer"}.</h1>
          <p>Here’s everything happening with your sweet orders.</p>
        </div>
        <Button onClick={() => setPage("menu")}>Start a new order</Button>
      </div>
      <div className="stats-grid">
        <article>
          <span>Active orders</span>
          <strong>{currentOrders.length}</strong>
          <small>Currently preparing</small>
        </article>
        <article>
          <span>Completed</span>
          <strong>{completed}</strong>
          <small>Sweet moments delivered</small>
        </article>
        <article>
          <span>Cancelled</span>
          <strong>{cancelled}</strong>
          <small>Preserved in order history</small>
        </article>
      </div>
      {currentOrders[0] && (
        <section className="dashboard-panel">
          <div className="panel-head">
            <h2>Current order</h2>
            <button onClick={() => openTracking(currentOrders[0].id)}>
              View tracking <Icon name="arrow" />
            </button>
          </div>
          <div className="current-order">
            <img src={safeProductImage(currentOrders[0].items[0]?.image)} alt="Current order" />
            <div>
              <span className="status-pill">{currentOrders[0].status}</span>
              <h3>{currentOrders[0].items.map((item) => item.name).join(", ")}</h3>
              <p>
                Order {currentOrders[0].id} · {currentOrders[0].fulfillment} on{" "}
                {currentOrders[0].preferredDate}
              </p>
            </div>
            <strong>₱{currentOrders[0].total.toLocaleString()}</strong>
          </div>
        </section>
      )}
      <section className="dashboard-panel account-orders-panel">
        <div className="panel-head">
          <h2>Purchases</h2>
          <span>{safeOrders.length} total orders</span>
        </div>
        {purchaseReviewsError && <p className="auth-error">{purchaseReviewsError}</p>}
        {safeOrders.length === 0 ? (
          <div className="empty-account-orders">
            <Icon name="bag" />
            <p>Your completed checkout orders will appear here.</p>
          </div>
        ) : (
          safeOrders.map((order) => (
            <article className="account-order-row" key={order.id}>
              <img src={safeProductImage(order.items[0]?.image)} alt={order.items[0]?.name} />
              <div>
                <span>
                  {order.id}
                  {order.isHistorical ? " · Historical (read-only)" : ""}
                </span>
                <strong>{order.items.map((item) => item.name).join(", ")}</strong>
                <small>
                  {order.items.reduce((sum, item) => sum + item.quantity, 0)} item
                  {order.items.reduce((sum, item) => sum + item.quantity, 0) === 1
                    ? ""
                    : "s"} · {paymentSummaryLabel(order)} · {orderDateTimeLabel(order)}
                </small>
              </div>
              <span className={`status-pill ${order.status === "CANCELLED" ? "cancelled" : ""}`}>
                {order.status}
              </span>
              <strong>₱{order.total.toLocaleString()}</strong>
              <div className="account-order-actions">
                <button onClick={() => openTracking(order.id)}>View order</button>
                <button onClick={() => viewReceipt(order)}>
                  {order.isHistorical ? "View order summary" : "View receipt"}
                </button>
                <button onClick={() => openTracking(order.id)}>Track My Order</button>
                {!order.isHistorical && ["ORDER CONFIRMED", "PREPARING"].includes(order.status) && (
                  <button className="danger-link" onClick={() => requestCancel(order.id)}>
                    Cancel order
                  </button>
                )}
                {purchaseReviewActions(order)}
              </div>
            </article>
          ))
        )}
      </section>
      <div className="account-sections">
        {[
          ["My Profile", "Update your name, email, and contact number."],
          ["Purchases", "Review your completed sweet orders."],
          ["Saved Addresses", "Manage delivery details for Taguig and Pateros."],
          ["Payment Information", "Review your preferred payment method."],
          ["Account Settings", "Manage password and notification preferences."],
        ].map(([title, text]) => (
          <button
            key={title}
            onClick={() =>
              setSection(
                title === "My Profile"
                  ? "profile"
                  : title === "Purchases"
                    ? "orders"
                    : title === "Saved Addresses"
                      ? "addresses"
                      : title === "Payment Information"
                        ? "payments"
                        : "settings",
              )
            }
          >
            <span>
              <Icon
                name={
                  title === "Saved Addresses"
                    ? "truck"
                    : title === "Payment Information"
                      ? "bag"
                      : "user"
                }
              />
            </span>
            <div>
              <strong>{title}</strong>
              <small>{text}</small>
            </div>
            <Icon name="arrow" />
          </button>
        ))}
      </div>
      <Button variant="ghost" className="logout-button" onClick={logout}>
        Log out
      </Button>
      {purchaseReviewModal}
    </main>
  )
}
