import { useState, useEffect } from "react"

import {
  CartItem,
  FlavorImages,
  IngredientAvailability,
  Product,
  ProductMedia,
} from "../types"

import {
  EATS_RIA_FLAVOR_FALLBACK_IMAGES,
  EATS_RIA_FLAVOR_OPTIONS,
  EATS_RIA_FROSTING_OPTIONS,
} from "../data/catalog"

import { Button, Icon } from "../components/ui"

import { safeProductImage } from "../utils/helpers"

import { CustomerReviews } from "../components/CustomerReviews"
import { apiRequest } from "../lib/backend"

export function ProductPage({
  product,

  close,

  add,

  buy,

  cartItem,

  updateItem,

  relatedProducts,

  selectRelated,

  viewAllReviews,

  ingredientAvailability,
  flavorImages,
  referenceUploadToken,
}: {
  product: Product

  close: () => void

  add: (
    p: Product,

    flavor: string,

    size: string,

    quantity?: number,

    options?: Partial<CartItem>,
  ) => void

  buy: (item: CartItem) => void

  cartItem?: CartItem

  updateItem?: (item: CartItem) => void

  relatedProducts: Product[]

  selectRelated: (product: Product) => void

  viewAllReviews: () => void

  ingredientAvailability: IngredientAvailability
  flavorImages: FlavorImages
  referenceUploadToken: string
}) {
  const flavors = EATS_RIA_FLAVOR_OPTIONS.filter(
    (option) => ingredientAvailability.flavors[option] !== false,
  )

  const frostings = EATS_RIA_FROSTING_OPTIONS.filter(
    (option) => ingredientAvailability.frostings[option] !== false,
  )

  const [flavor, setFlavor] = useState(
    cartItem?.flavor &&
      flavors.includes(
        cartItem.flavor as typeof EATS_RIA_FLAVOR_OPTIONS[number],
      )
      ? cartItem.flavor
      : flavors[0] || "",
  )

  const [size, setSize] = useState(cartItem?.size || "6 inch")

  const [quantity, setQuantity] = useState(cartItem?.quantity || 1)

  const [frosting, setFrosting] = useState(
    cartItem?.frosting &&
      frostings.includes(
        cartItem.frosting as typeof EATS_RIA_FROSTING_OPTIONS[number],
      )
      ? cartItem.frosting
      : frostings[0] || "",
  )

  useEffect(() => {
    if (!flavors.includes(flavor as typeof EATS_RIA_FLAVOR_OPTIONS[number])) {
      setFlavor(flavors[0] || "")
    }

    if (
      !frostings.includes(frosting as typeof EATS_RIA_FROSTING_OPTIONS[number])
    ) {
      setFrosting(frostings[0] || "")
    }
  }, [flavors.join("|"), frostings.join("|"), flavor, frosting])

  const [design, setDesign] = useState(cartItem?.design || "Standard design")

  const [message, setMessage] = useState(cartItem?.message || "")

  const [instructions, setInstructions] = useState(cartItem?.instructions || "")

  const [theme, setTheme] = useState(cartItem?.theme || "")

  const [colors, setColors] = useState(cartItem?.colors || "")

  const [personalizedFor, setPersonalizedFor] = useState(
    cartItem?.personalizedFor || "",
  )

  const [cupcakeDesign, setCupcakeDesign] = useState(
    cartItem?.cupcakeDesign || "",
  )

  const [referenceName, setReferenceName] = useState(
    cartItem?.referenceName || "",
  )

  const [referenceImagePath, setReferenceImagePath] = useState(
    cartItem?.referenceImagePath || "",
  )

  const [referencePreview, setReferencePreview] = useState("")

  const [referenceUploadError, setReferenceUploadError] = useState("")

  const [referenceUploading, setReferenceUploading] = useState(false)

  useEffect(() => {
    return () => {
      if (referencePreview) URL.revokeObjectURL(referencePreview)
    }
  }, [referencePreview])

  const [customTerms, setCustomTerms] = useState(false)

  const [activeMediaIndex, setActiveMediaIndex] = useState(0)

  const uploadedMedia = (product.media || [])
    .filter(
      (item): item is ProductMedia => Boolean(item?.url),
    )
    .slice(0, 4)

  const gallery = uploadedMedia.length
    ? uploadedMedia
    : [{ url: product.image, kind: "image" as const }]

  const activeMedia = gallery[activeMediaIndex] || gallery[0]

  useEffect(() => setActiveMediaIndex(0), [product.id])

  const sizeFee = size.startsWith("8") ? 450 : size.startsWith("10") ? 850 : 0

  const isCustomized = ["Minimalist Cake", "Number Cake", "Money Cake"].some(
    (category) => product.category.includes(category),
  )

  const isCupcake = product.category.toLowerCase().includes("cupcake")

  const customizationFee = isCustomized
    ? design === "Fully customized"
      ? 500
      : design === "Personalized colors"
        ? 250
        : 150
    : 0

  const configuredPrice = product.price + sizeFee + customizationFee

  const configuredOptions = {
    frosting,

    design,

    message,

    instructions,

    theme,

    colors,

    personalizedFor,

    cupcakeDesign,

    referenceName,

    referenceImagePath,

    customizationFee,

    price: configuredPrice,
  }

  const configuredItem: CartItem = {
    ...product,

    quantity,

    flavor,

    size,

    ...configuredOptions,
  }

  const uploadReferenceImage = async (file?: File) => {
    if (!file) return
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setReferenceUploadError("Reference images must be JPG or PNG files.")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setReferenceUploadError("Reference images must be 10 MB or smaller.")
      return
    }

    setReferenceUploading(true)
    setReferenceUploadError("")
    try {
      const formData = new FormData()
      formData.append("image", file)
      const result = await apiRequest<{ referenceImagePath: string }>(
        "/orders/reference-images",
        {
          method: "POST",
          headers: { "X-Guest-Order-Token": referenceUploadToken },
          body: formData,
        },
      )
      const oldPath = referenceImagePath
      setReferenceName(file.name)
      setReferenceImagePath(result.referenceImagePath)
      setReferencePreview(URL.createObjectURL(file))
      if (oldPath) {
        await apiRequest("/orders/reference-images", {
          method: "DELETE",
          headers: { "X-Guest-Order-Token": referenceUploadToken },
          body: JSON.stringify({ referenceImagePath: oldPath }),
        })
      }
    } catch (error) {
      setReferenceUploadError(
        error instanceof Error ? error.message : "The reference image could not be uploaded.",
      )
    } finally {
      setReferenceUploading(false)
    }
  }

  const removeReferenceImage = async () => {
    if (referenceImagePath) {
      setReferenceUploading(true)
      setReferenceUploadError("")
      try {
        await apiRequest("/orders/reference-images", {
          method: "DELETE",
          headers: { "X-Guest-Order-Token": referenceUploadToken },
          body: JSON.stringify({ referenceImagePath }),
        })
      } catch (error) {
        setReferenceUploadError(
          error instanceof Error ? error.message : "The reference image could not be removed.",
        )
        setReferenceUploading(false)
        return
      }
      setReferenceUploading(false)
    }
    setReferenceName("")
    setReferenceImagePath("")
    setReferencePreview("")
  }

  return (
    <main className="page-main product-details-page">
      <button className="product-back-link" onClick={close}>
        <Icon name="arrow" /> Back to menu
      </button>
      <div className="product-page-layout">
        <div className="product-page-main">
          <div className="product-modal">
            <div className="product-visual-column">
              <div className="product-media">
                <div className="product-gallery-main">
                  {activeMedia.kind === "video" ? (
                    <video
                      key={activeMedia.url}
                      src={activeMedia.url}
                      controls
                      playsInline
                      preload="metadata"
                      aria-label={`${product.name} product video`}
                    />
                  ) : (
                    <img
                      key={activeMedia.url}
                      className="configured-product-image"
                      src={safeProductImage(activeMedia.url)}
                      alt={`${product.name} product view ${activeMediaIndex + 1}`}
                    />
                  )}
                  <span className="product-gallery-count">
                    {String(activeMediaIndex + 1).padStart(2, "0")} /{" "}
                    {String(gallery.length).padStart(2, "0")}
                  </span>
                </div>
                {gallery.length > 1 && (
                  <div
                    className="product-thumbnails"
                    role="group"
                    aria-label="Product gallery"
                  >
                    {gallery.map((item, index) => (
                      <button
                        type="button"
                        className={activeMediaIndex === index ? "active" : ""}
                        onClick={() => setActiveMediaIndex(index)}
                        key={`${index}-${item.url}`}
                        aria-label={`Show product view ${index + 1}`}
                        aria-pressed={activeMediaIndex === index}
                      >
                        {item.kind === "video" ? (
                          <video
                            src={item.url}
                            muted
                            playsInline
                            preload="metadata"
                          />
                        ) : (
                          <img src={safeProductImage(item.url)} alt="" />
                        )}
                        {item.kind === "video" && (
                          <span className="product-video-mark">VIDEO</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <section className="product-description-panel product-details-summary">
                <span className="product-category">About this cake</span>
                <h2>Made for your celebration</h2>
                <p>{product.description}</p>
                <span className="product-made-fresh">
                  {product.available === false
                    ? "Currently unavailable"
                    : "Freshly made to order"}
                </span>
              </section>
              <CustomerReviews product={product} viewAllReviews={viewAllReviews} />
            </div>
            <div className="modal-copy">
              <span className="product-category">{product.category}</span>
              <h2>{product.name}</h2>
              <p className="product-config-intro">
                Customize this cake in three simple steps.
              </p>
              <strong className="modal-price">
                ₱{configuredPrice.toLocaleString()}
              </strong>
              <section className="product-config-section">
                <div className="product-config-step">
                  <span>01</span>
                  <div>
                    <h3>Choose a flavor</h3>
                    <p>
                      Your flavor choice is separate from the product photos.
                    </p>
                  </div>
                </div>
                <fieldset className="flavor-picker">
                  <legend className="sr-only">Choose a flavor</legend>
                  <div>
                    {flavors.map((option) => (
                      <button
                        type="button"
                        className={flavor === option ? "active" : ""}
                        key={option}
                        onClick={() => setFlavor(option)}
                      >
                        <img
                          src={safeProductImage(
                            flavorImages[option] ||
                              EATS_RIA_FLAVOR_FALLBACK_IMAGES[option],
                          )}
                          alt=""
                        />
                        <span>{option}</span>
                        <small>
                          {flavor === option ? "Selected" : "Included"}
                        </small>
                      </button>
                    ))}
                  </div>
                </fieldset>
              </section>
              <section className="product-config-section">
                <div className="product-config-step">
                  <span>02</span>
                  <div>
                    <h3>Set size and finish</h3>
                    <p>Adjust portions, decoration, and frosting.</p>
                  </div>
                </div>
                <label className="product-size-field">
                  Size
                  <select
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                  >
                    <option>6 inch</option>
                    <option>8 inch (+₱450)</option>
                    <option>10 inch (+₱850)</option>
                  </select>
                </label>
                <div className="product-option-row">
                  <label>
                    Customization
                    <select
                      value={design}
                      onChange={(event) => setDesign(event.target.value)}
                    >
                      <option>Standard design</option>
                      <option>Personalized colors</option>
                      <option>Fully customized</option>
                    </select>
                  </label>
                  <label>
                    Quantity
                    <span className="modal-quantity">
                      <button
                        type="button"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      >
                        <Icon name="minus" />
                      </button>
                      <strong>{quantity}</strong>
                      <button
                        type="button"
                        onClick={() => setQuantity(quantity + 1)}
                      >
                        <Icon name="plus" />
                      </button>
                    </span>
                  </label>
                </div>
                <label className="product-frosting-field">
                  Frosting
                  <select
                    value={frosting}
                    onChange={(event) => setFrosting(event.target.value)}
                  >
                    {frostings.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
              </section>
              <section className="product-config-section">
                <div className="product-config-step">
                  <span>03</span>
                  <div>
                    <h3>Add your details</h3>
                    <p>Share the finishing touches for your order.</p>
                  </div>
                </div>
                <label>
                  Cake message
                  <input
                    className="modal-input"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Your message on the cake"
                  />
                </label>
                {isCustomized && (
                  <div className="custom-cake-fields">
                    <h3>Customization details</h3>
                    <label>
                      Theme / Design Style
                      <input
                        className="modal-input"
                        value={theme}
                        onChange={(event) => setTheme(event.target.value)}
                        placeholder="Celebration theme and design direction"
                      />
                    </label>
                    <label>
                      Preferred Colors
                      <input
                        className="modal-input"
                        value={colors}
                        onChange={(event) => setColors(event.target.value)}
                        placeholder="Pink, cream, maroon..."
                      />
                    </label>
                    <label>
                      Personalized Name / Age
                      <input
                        className="modal-input"
                        value={personalizedFor}
                        onChange={(event) =>
                          setPersonalizedFor(event.target.value)
                        }
                        placeholder="Name and age, if applicable"
                      />
                    </label>
                    <div className="custom-price-summary">
                      <span>
                        Base price{" "}
                        <strong>₱{product.price.toLocaleString()}</strong>
                      </span>
                      <span>
                        Size <strong>₱{sizeFee.toLocaleString()}</strong>
                      </span>
                      <span>
                        Customization fee{" "}
                        <strong>₱{customizationFee.toLocaleString()}</strong>
                      </span>
                      <span>
                        Total × {quantity}{" "}
                        <strong>
                          ₱{(configuredPrice * quantity).toLocaleString()}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
                {isCupcake && (
                  <div className="custom-cake-fields">
                    <h3>Cupcake design details</h3>
                    <label>
                      Design / topper style
                      <input
                        className="modal-input"
                        value={cupcakeDesign}
                        onChange={(event) =>
                          setCupcakeDesign(event.target.value)
                        }
                        placeholder="Colors, toppers, piping style, or theme"
                      />
                    </label>
                  </div>
                )}
                <label>
                  Special instructions
                  <textarea
                    rows={3}
                    value={instructions}
                    onChange={(event) => setInstructions(event.target.value)}
                    placeholder="Color requests or allergy notes..."
                  />
                </label>
                <label className="upload product-upload">
                  <Icon name="upload" />
                  <span>
                    {referenceUploading ? "Uploading reference image…" : "Upload a reference image"}
                    <small>PNG or JPG, up to 10 MB</small>
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    disabled={referenceUploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      event.currentTarget.value = ""
                      void uploadReferenceImage(file)
                    }}
                  />
                </label>
                {referenceName && (
                  <div className="reference-image-preview">
                    {referencePreview && (
                      <img src={referencePreview} alt="Selected cake reference" />
                    )}
                    <span>
                      <strong>Reference image attached to your order</strong>
                      <small>{referenceName}</small>
                    </span>
                    <button
                      type="button"
                      disabled={referenceUploading}
                      onClick={() => void removeReferenceImage()}
                    >
                      Remove
                    </button>
                  </div>
                )}
                {referenceUploadError && (
                  <p className="reference-image-error" role="alert">
                    {referenceUploadError}
                  </p>
                )}
              </section>
              {isCustomized && (
                <label className="custom-terms-check">
                  <input
                    type="checkbox"
                    checked={customTerms}
                    onChange={(event) => setCustomTerms(event.target.checked)}
                  />
                  <span>
                    I acknowledge the Customized Cake Terms: handmade designs
                    may vary; materials depend on availability; reference images
                    are guidance; complex requests may add charges; details must
                    be reviewed before confirmation; post-confirmation changes
                    may not be possible; and cakes require careful delivery.
                  </span>
                </label>
              )}
              <div className="product-purchase-actions">
                <Button
                  disabled={
                    referenceUploading ||
                    product.available === false ||
                    !flavors.includes(
                      flavor as typeof EATS_RIA_FLAVOR_OPTIONS[number],
                    ) ||
                    !frostings.includes(
                      frosting as typeof EATS_RIA_FROSTING_OPTIONS[number],
                    ) ||
                    (isCustomized && !customTerms)
                  }
                  onClick={() => {
                    if (cartItem && updateItem) updateItem(configuredItem)
                    else add(product, flavor, size, quantity, configuredOptions)
                  }}
                >
                  {product.available === false
                    ? "Currently unavailable"
                    : isCustomized && !customTerms
                      ? "Accept Customized Cake Terms to continue"
                      : cartItem
                        ? `Update Cart · ₱${(configuredPrice * quantity).toLocaleString()}`
                        : `Add to Cart · ₱${(configuredPrice * quantity).toLocaleString()}`}
                </Button>
                {!cartItem && (
                  <Button
                    variant="secondary"
                    disabled={
                      referenceUploading ||
                      product.available === false ||
                      !flavors.includes(
                        flavor as typeof EATS_RIA_FLAVOR_OPTIONS[number],
                      ) ||
                      !frostings.includes(
                        frosting as typeof EATS_RIA_FROSTING_OPTIONS[number],
                      ) ||
                      (isCustomized && !customTerms)
                    }
                    onClick={() => buy(configuredItem)}
                  >
                    Buy Now
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
        <aside className="product-page-sidebar">
          <section className="related-products">
            <div className="related-products-heading">
              <div>
                <span className="product-category">You may also like</span>
                <h2>Related Cakes</h2>
              </div>
            </div>
            <div className="related-products-grid">
              {relatedProducts.map((related) => (
                <button key={related.id} onClick={() => selectRelated(related)}>
                  <img
                    src={safeProductImage(related.image)}
                    alt={related.name}
                  />
                  <span>
                    <strong>{related.name}</strong>
                    <small>₱{related.price.toLocaleString()}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </main>
  )
}
