import { useState, useEffect } from "react"
import { CartItem, FlavorImages, IngredientAvailability, Product } from "../types"
import {
  EATS_RIA_FLAVOR_FALLBACK_IMAGES,
  EATS_RIA_FLAVOR_OPTIONS,
  EATS_RIA_FROSTING_OPTIONS,
} from "../data/catalog"
import { Button, Icon } from "../components/ui"
import { safeProductImage } from "../utils/helpers"
import { CustomerReviews } from "../components/CustomerReviews"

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
}) {
  const flavors = EATS_RIA_FLAVOR_OPTIONS.filter(
    (option) => ingredientAvailability.flavors[option] !== false,
  )
  const frostings = EATS_RIA_FROSTING_OPTIONS.filter(
    (option) => ingredientAvailability.frostings[option] !== false,
  )
  const [flavor, setFlavor] = useState(
    cartItem?.flavor &&
      flavors.includes(cartItem.flavor as (typeof EATS_RIA_FLAVOR_OPTIONS)[number])
      ? cartItem.flavor
      : flavors[0] || "",
  )
  const [size, setSize] = useState(cartItem?.size || "6 inch")
  const [quantity, setQuantity] = useState(cartItem?.quantity || 1)
  const [frosting, setFrosting] = useState(
    cartItem?.frosting &&
      frostings.includes(cartItem.frosting as (typeof EATS_RIA_FROSTING_OPTIONS)[number])
      ? cartItem.frosting
      : frostings[0] || "",
  )
  useEffect(() => {
    if (!flavors.includes(flavor as (typeof EATS_RIA_FLAVOR_OPTIONS)[number])) {
      setFlavor(flavors[0] || "")
    }
    if (!frostings.includes(frosting as (typeof EATS_RIA_FROSTING_OPTIONS)[number])) {
      setFrosting(frostings[0] || "")
    }
  }, [flavors.join("|"), frostings.join("|"), flavor, frosting])
  const [design, setDesign] = useState(cartItem?.design || "Standard design")
  const [message, setMessage] = useState(cartItem?.message || "")
  const [instructions, setInstructions] = useState(cartItem?.instructions || "")
  const [theme, setTheme] = useState(cartItem?.theme || "")
  const [colors, setColors] = useState(cartItem?.colors || "")
  const [personalizedFor, setPersonalizedFor] = useState(cartItem?.personalizedFor || "")
  const [cupcakeDesign, setCupcakeDesign] = useState(cartItem?.cupcakeDesign || "")
  const [referenceName, setReferenceName] = useState(cartItem?.referenceName || "")
  const [customTerms, setCustomTerms] = useState(false)
  const flavorImageFor = (name: string) =>
    flavorImages[name] || EATS_RIA_FLAVOR_FALLBACK_IMAGES[name] || product.image
  const sizeFee = size.startsWith("8") ? 450 : size.startsWith("10") ? 850 : 0
  const isCustomized = ["Minimalist Cake", "Number Cake", "Money Cake"].some((category) =>
    product.category.includes(category),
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
    customizationFee,
    image: flavorImageFor(flavor),
    price: configuredPrice,
  }
  const configuredItem: CartItem = {
    ...product,
    quantity,
    flavor,
    size,
    ...configuredOptions,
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
                <img
                  className="configured-product-image"
                  key={flavor}
                  src={safeProductImage(flavorImageFor(flavor))}
                  alt={`${flavor} ${product.name}`}
                />
                <div className="product-thumbnails">
                  {flavors.map((option) => (
                    <button
                      type="button"
                      className={flavor === option ? "active" : ""}
                      onClick={() => setFlavor(option)}
                      key={option}
                    >
                      <img
                        src={safeProductImage(flavorImageFor(option))}
                        alt={`${option} preview`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <section className="product-description-panel product-details-summary">
                <span className="product-category">About this cake</span>
                <h2>Description</h2>
                <p>{product.description}</p>
                <div className="selected-configuration-content">
                  <span className="product-category">Cake details</span>
                  <h3>Selected Configuration</h3>
                  <dl>
                    <div>
                      <dt>Category</dt>
                      <dd>{product.category}</dd>
                    </div>
                    <div>
                      <dt>Availability</dt>
                      <dd>
                        {product.available === false
                          ? "Currently unavailable"
                          : "Made fresh to order"}
                      </dd>
                    </div>
                    <div>
                      <dt>Flavor</dt>
                      <dd>{flavor}</dd>
                    </div>
                    <div>
                      <dt>Size</dt>
                      <dd>{size}</dd>
                    </div>
                    <div>
                      <dt>Frosting</dt>
                      <dd>{frosting}</dd>
                    </div>
                    <div>
                      <dt>Customization</dt>
                      <dd>{design}</dd>
                    </div>
                    <div>
                      <dt>Quantity</dt>
                      <dd>{quantity}</dd>
                    </div>
                    <div>
                      <dt>Cake message</dt>
                      <dd>{message.trim() || "None selected"}</dd>
                    </div>
                    {isCustomized && (
                      <>
                        <div>
                          <dt>Theme</dt>
                          <dd>{theme.trim() || "To be confirmed"}</dd>
                        </div>
                        <div>
                          <dt>Preferred colors</dt>
                          <dd>{colors.trim() || "To be confirmed"}</dd>
                        </div>
                        <div>
                          <dt>Personalization</dt>
                          <dd>{personalizedFor.trim() || "None selected"}</dd>
                        </div>
                        <div>
                          <dt>Customization fee</dt>
                          <dd>₱{customizationFee.toLocaleString()}</dd>
                        </div>
                      </>
                    )}
                    {isCupcake && (
                      <div>
                        <dt>Cupcake design</dt>
                        <dd>{cupcakeDesign.trim() || "Standard design"}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </section>
            </div>
            <div className="modal-copy">
              <span className="product-category">{product.category}</span>
              <h2>{product.name}</h2>
              <p>
                {product.description} Every order is baked fresh and can be personalized for your
                celebration.
              </p>
              <strong className="modal-price">₱{configuredPrice.toLocaleString()}</strong>
              <fieldset className="flavor-picker">
                <legend>Choose a flavor</legend>
                <div>
                  {flavors.map((option) => (
                    <button
                      type="button"
                      className={flavor === option ? "active" : ""}
                      key={option}
                      onClick={() => setFlavor(option)}
                    >
                      <img src={safeProductImage(flavorImageFor(option))} alt="" />
                      <span>{option}</span>
                      <small>Included</small>
                    </button>
                  ))}
                </div>
              </fieldset>
              <label>
                Size
                <select value={size} onChange={(e) => setSize(e.target.value)}>
                  <option>6 inch</option>
                  <option>8 inch (+₱450)</option>
                  <option>10 inch (+₱850)</option>
                </select>
              </label>
              <div className="product-option-row">
                <label>
                  Quantity
                  <span className="modal-quantity">
                    <button onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                      <Icon name="minus" />
                    </button>
                    <strong>{quantity}</strong>
                    <button onClick={() => setQuantity(quantity + 1)}>
                      <Icon name="plus" />
                    </button>
                  </span>
                </label>
                <label>
                  Customization
                  <select value={design} onChange={(event) => setDesign(event.target.value)}>
                    <option>Standard design</option>
                    <option>Personalized colors</option>
                    <option>Fully customized</option>
                  </select>
                </label>
              </div>
              <label>
                Frosting
                <select value={frosting} onChange={(event) => setFrosting(event.target.value)}>
                  {frostings.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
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
                      onChange={(event) => setPersonalizedFor(event.target.value)}
                      placeholder="Name and age, if applicable"
                    />
                  </label>
                  <div className="custom-price-summary">
                    <span>
                      Base price <strong>₱{product.price.toLocaleString()}</strong>
                    </span>
                    <span>
                      Size <strong>₱{sizeFee.toLocaleString()}</strong>
                    </span>
                    <span>
                      Customization fee <strong>₱{customizationFee.toLocaleString()}</strong>
                    </span>
                    <span>
                      Total × {quantity}{" "}
                      <strong>₱{(configuredPrice * quantity).toLocaleString()}</strong>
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
                      onChange={(event) => setCupcakeDesign(event.target.value)}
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
                  placeholder="Cake message, color requests, or allergy notes..."
                />
              </label>
              <label className="upload product-upload">
                <Icon name="upload" />
                <span>
                  Upload a reference image<small>PNG or JPG, up to 10 MB</small>
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(event) => setReferenceName(event.target.files?.[0]?.name || "")}
                />
              </label>
              {isCustomized && (
                <label className="custom-terms-check">
                  <input
                    type="checkbox"
                    checked={customTerms}
                    onChange={(event) => setCustomTerms(event.target.checked)}
                  />
                  <span>
                    I acknowledge the Customized Cake Terms: handmade designs may vary; materials
                    depend on availability; reference images are guidance; complex requests may add
                    charges; details must be reviewed before confirmation; post-confirmation changes
                    may not be possible; and cakes require careful delivery.
                  </span>
                </label>
              )}
              <div className="product-purchase-actions">
                <Button
                  disabled={
                    product.available === false ||
                    !flavors.includes(flavor as (typeof EATS_RIA_FLAVOR_OPTIONS)[number]) ||
                    !frostings.includes(frosting as (typeof EATS_RIA_FROSTING_OPTIONS)[number]) ||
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
                      product.available === false ||
                      !flavors.includes(flavor as (typeof EATS_RIA_FLAVOR_OPTIONS)[number]) ||
                      !frostings.includes(frosting as (typeof EATS_RIA_FROSTING_OPTIONS)[number]) ||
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
                  <img src={safeProductImage(related.image)} alt={related.name} />
                  <span>
                    <strong>{related.name}</strong>
                    <small>₱{related.price.toLocaleString()}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
          <CustomerReviews product={product} viewAllReviews={viewAllReviews} />
        </aside>
      </div>
    </main>
  )
}
