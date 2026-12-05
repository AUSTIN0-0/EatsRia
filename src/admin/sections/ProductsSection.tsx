import { apiRequest } from "../../lib/backend"

import { safeProductImage } from "../../utils/helpers"
import { Button } from "../../components/ui"

import {
  EATS_RIA_FLAVOR_FALLBACK_IMAGES,
  EATS_RIA_FLAVOR_OPTIONS,
  EATS_RIA_FROSTING_OPTIONS,
} from "../../data/catalog"
import type { AdminCtx } from "../useAdminDashboard"

export function ProductsSection({ d }: { d: AdminCtx }) {
  const {
    catalog,
    categoryNames,
    developmentPreview,
    flavorImageError,
    flavorImageNotice,
    flavorImageSaving,
    flavorImages,
    ingredientDraft,
    ingredientError,
    ingredientNotice,
    ingredientSaving,
    removeFlavorImage,
    saveIngredientAvailability,
    setAddProductOpen,
    setAdminNotice,
    setCatalog,
    setIngredientDraft,
    setProductDraft,
    setProductError,
    uploadFlavorImage,
  } = d

  return (
    <section className="admin-panel product-management">
      <div className="admin-panel-heading">
        <div>
          <span>Shared customer catalog</span>
          <h2>Manage products</h2>
        </div>
        <Button
          onClick={() => {
            setProductDraft((current) => ({
              ...current,
              category: current.category || categoryNames[0] || "",
            }))
            setProductError("")
            setAddProductOpen(true)
          }}
        >
          Add product
        </Button>
      </div>
      <section className="eatsria-ingredient-manager" aria-label="Flavor and frosting availability">
        <div>
          <span className="product-category">Testing inventory controls</span>
          <h3>Flavor &amp; Frosting Availability</h3>
          <p>
            Controls apply to all cakes. Unavailable choices disappear from product customization.
            Existing order history remains unchanged.
          </p>
        </div>
        <div className="eatsria-ingredient-grid">
          {(["flavors", "frostings"] as const).map((type) => (
            <fieldset key={type}>
              <legend>{type === "flavors" ? "Cake flavors" : "Frostings"}</legend>
              {(type === "flavors" ? EATS_RIA_FLAVOR_OPTIONS : EATS_RIA_FROSTING_OPTIONS).map(
                (name) => (
                  <label key={`${type}-${name}`}>
                    <span>
                      {name}{" "}
                      <small>{ingredientDraft[type][name] ? "Available" : "Unavailable"}</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={ingredientDraft[type][name] !== false}
                      disabled={ingredientSaving}
                      onChange={(event) =>
                        setIngredientDraft((current) => ({
                          ...current,
                          [type]: { ...current[type], [name]: event.target.checked },
                        }))
                      }
                    />
                  </label>
                ),
              )}
            </fieldset>
          ))}
        </div>
        {ingredientError && (
          <p role="alert" className="auth-error">
            {ingredientError}
          </p>
        )}
        {ingredientNotice && (
          <p role="status" className="settings-success">
            {ingredientNotice}
          </p>
        )}
        <Button
          onClick={() => void saveIngredientAvailability()}
          disabled={ingredientSaving || developmentPreview}
        >
          {ingredientSaving ? "Saving availability…" : "Save flavor & frosting availability"}
        </Button>
      </section>
      <section className="eatsria-flavor-image-manager" aria-label="Flavor image manager">
        <div>
          <span className="product-category">STEP 25 · Testing-only</span>
          <h3>Manage Flavor Images</h3>
          <p>
            One image per flavor, shared across every cake. Upload JPG/PNG (max 2 MB). Frostings
            remain text-only.
          </p>
        </div>
        <div className="eatsria-flavor-image-grid">
          {EATS_RIA_FLAVOR_OPTIONS.map((name) => (
            <article key={name} className="eatsria-flavor-image-card">
              <img
                src={safeProductImage(flavorImages[name] || EATS_RIA_FLAVOR_FALLBACK_IMAGES[name])}
                alt={`${name} flavor image preview`}
                loading="lazy"
              />
              <strong>{name}</strong>
              <small>{flavorImages[name] ? "Custom image · Published" : "Default image"}</small>
              <div className="eatsria-flavor-image-actions">
                <label className="eatsria-flavor-upload">
                  {flavorImageSaving === name
                    ? "Saving…"
                    : flavorImages[name]
                      ? "Change image"
                      : "Upload image"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                    aria-label={`Upload or replace ${name} flavor image`}
                    disabled={!!flavorImageSaving || developmentPreview}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0]
                      event.currentTarget.value = ""
                      if (file) void uploadFlavorImage(name, file)
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={!flavorImages[name] || !!flavorImageSaving || developmentPreview}
                  onClick={() => void removeFlavorImage(name)}
                  aria-label={`Remove ${name} custom image`}
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
        {flavorImageError && (
          <p role="alert" className="auth-error">
            {flavorImageError}
          </p>
        )}
        {flavorImageNotice && (
          <p role="status" className="settings-success">
            {flavorImageNotice}
          </p>
        )}
      </section>
      <div className="product-admin-list">
        {catalog.map((product) => (
          <article key={product.id}>
            <img src={safeProductImage(product.image)} alt={product.name} />
            <div className="product-admin-fields">
              <label>
                Product name
                <input
                  value={product.name}
                  onChange={(event) =>
                    setCatalog((current) =>
                      current.map((item) =>
                        item.id === product.id ? { ...item, name: event.target.value } : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Category
                <select
                  value={product.category}
                  onChange={(event) =>
                    setCatalog((current) =>
                      current.map((item) =>
                        item.id === product.id ? { ...item, category: event.target.value } : item,
                      ),
                    )
                  }
                >
                  {categoryNames.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>
              <label className="product-description-field">
                Description
                <textarea
                  value={product.description}
                  onChange={(event) =>
                    setCatalog((current) =>
                      current.map((item) =>
                        item.id === product.id
                          ? { ...item, description: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Price
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={product.price}
                  onChange={(event) =>
                    setCatalog((current) =>
                      current.map((item) =>
                        item.id === product.id
                          ? { ...item, price: Math.max(0, Number(event.target.value)) }
                          : item,
                      ),
                    )
                  }
                />
              </label>
            </div>
            <label>
              Change image
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (!file) return
                  const reader = new FileReader()
                  reader.onload = () =>
                    setCatalog((current) =>
                      current.map((item) =>
                        item.id === product.id ? { ...item, image: String(reader.result) } : item,
                      ),
                    )
                  reader.readAsDataURL(file)
                }}
              />
            </label>
            <label className="availability-toggle">
              <input
                type="checkbox"
                checked={product.available !== false}
                onChange={(event) =>
                  setCatalog((current) =>
                    current.map((item) =>
                      item.id === product.id ? { ...item, available: event.target.checked } : item,
                    ),
                  )
                }
              />{" "}
              Available
            </label>
            <button
              className="delete-product"
              onClick={async () => {
                const nextCatalog = catalog.filter((item) => item.id !== product.id)
                try {
                  await apiRequest("/admin/store", {
                    method: "PUT",
                    body: JSON.stringify({ catalog: nextCatalog }),
                  })
                  setCatalog(nextCatalog)
                  setAdminNotice(`${product.name} was deleted.`)
                } catch (error) {
                  setAdminNotice(
                    error instanceof Error ? error.message : "The product could not be deleted.",
                  )
                }
              }}
            >
              Delete
            </button>
          </article>
        ))}
      </div>
    </section>
  )
}
