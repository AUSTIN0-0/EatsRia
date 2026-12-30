import { useState } from "react"

import { safeProductImage } from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"
import type { Product } from "../../types"
import { ProductMediaEditor, removeUnusedProductMedia } from "../ProductMediaEditor"

import {
  EATS_RIA_FLAVOR_FALLBACK_IMAGES,
  EATS_RIA_FLAVOR_OPTIONS,
  EATS_RIA_FROSTING_OPTIONS,
} from "../../data/catalog"
import type { AdminCtx } from "../useAdminDashboard"

export function ProductsSection({ d }: { d: AdminCtx }) {
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [editingDraft, setEditingDraft] = useState<Product | null>(null)
  const [mediaUploading, setMediaUploading] = useState(false)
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
    productSaving,
    productError,
    saveIngredientAvailability,
    saveCatalog,
    setAddProductOpen,
    setIngredientDraft,
    setProductDraft,
    setProductError,
    uploadFlavorImage,
  } = d
  const displayedProducts =
    selectedCategory === "All"
      ? catalog
      : catalog.filter((product) => product.category === selectedCategory)

  const editProduct = (product: Product) => {
    setEditingProduct(product)
    setEditingDraft({ ...product })
    setProductError("")
  }

  const saveProduct = async () => {
    if (!editingDraft || !editingProduct) return
    if (
      !editingDraft.name.trim() ||
      !editingDraft.category.trim() ||
      !Number.isFinite(editingDraft.price) ||
      editingDraft.price < 0 ||
      (editingDraft.stock !== undefined &&
        (!Number.isInteger(editingDraft.stock) || editingDraft.stock < 0))
    ) {
      setProductError("Enter a product name, category, valid price, and non-negative whole-number stock.")
      return
    }
    const nextCatalog = catalog.map((item) =>
      item.id === editingProduct.id ? editingDraft : item,
    )
    if (await saveCatalog(nextCatalog, `${editingDraft.name} was updated.`)) {
      const currentPaths = new Set(
        (editingDraft.media || []).flatMap((item) => item?.path ? [item.path] : []),
      )
      const removedPaths = (editingProduct.media || [])
        .flatMap((item) => item?.path ? [item.path] : [])
        .filter((path) => !currentPaths.has(path))
      try {
        await removeUnusedProductMedia(editingProduct.id, removedPaths)
      } catch (error) {
        setProductError(
          error instanceof Error
            ? `Product saved, but old media cleanup failed: ${error.message}`
            : "Product saved, but old media cleanup failed.",
        )
        return
      }
      setEditingProduct(null)
      setEditingDraft(null)
    }
  }

  const closeEditor = async () => {
    if (editingProduct && editingDraft) {
      const persistedPaths = new Set(
        (editingProduct.media || []).flatMap((item) => item?.path ? [item.path] : []),
      )
      const temporaryPaths = (editingDraft.media || [])
        .flatMap((item) => item?.path ? [item.path] : [])
        .filter((path) => !persistedPaths.has(path))
      try {
        await removeUnusedProductMedia(editingProduct.id, temporaryPaths)
      } catch (error) {
        setProductError(
          error instanceof Error ? error.message : "Unused product media could not be removed.",
        )
        return
      }
    }
    setEditingProduct(null)
    setEditingDraft(null)
    setProductError("")
  }

  const removeProduct = async () => {
    if (!editingProduct || !editingDraft) return
    const paths = new Set(
      [...(editingProduct.media || []), ...(editingDraft.media || [])]
        .flatMap((item) => item?.path ? [item.path] : []),
    )
    if (
      await saveCatalog(
        catalog.filter((item) => item.id !== editingProduct.id),
        `${editingProduct.name} was removed.`,
      )
    ) {
      try {
        await removeUnusedProductMedia(editingProduct.id, [...paths])
      } catch (error) {
        setProductError(
          error instanceof Error
            ? `Product removed, but its gallery media cleanup failed: ${error.message}`
            : "Product removed, but its gallery media cleanup failed.",
        )
        return
      }
      setEditingProduct(null)
      setEditingDraft(null)
    }
  }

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
      <details className="staff-inventory-options">
        <summary>Shared flavor, frosting &amp; image settings</summary>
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
      </details>
      <div className="staff-product-browser">
        <div className="staff-product-filters" role="group" aria-label="Filter products by category">
          {["All", ...categoryNames].map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={selectedCategory === category}
              className={selectedCategory === category ? "active" : ""}
              onClick={() => setSelectedCategory(category)}
            >
              <span>{category}</span>
              <span className="staff-product-filter-count">
                {category === "All"
                  ? catalog.length
                  : catalog.filter((product) => product.category === category).length}
              </span>
            </button>
          ))}
        </div>
        <p className="staff-product-result-count" role="status">
          Showing {displayedProducts.length} {displayedProducts.length === 1 ? "product" : "products"}
          {selectedCategory !== "All" ? ` in ${selectedCategory}` : ""}
        </p>
        <p className="staff-product-media-help">
          Select a product to manage its customer gallery. Each product can show up to four JPG, PNG, GIF, or MP4 files.
        </p>
        <div className="staff-product-grid">
          {displayedProducts.map((product) => (
            <button
              type="button"
              className="staff-product-card"
              key={product.id}
              onClick={() => editProduct(product)}
              aria-label={`Edit ${product.name}`}
            >
              <img src={safeProductImage(product.image)} alt="" />
              <strong>{product.name}</strong>
            </button>
          ))}
        </div>
        {displayedProducts.length === 0 && (
          <p className="admin-empty-copy">No products in this category.</p>
        )}
      </div>
      {editingProduct && editingDraft && (
        <div className="overlay staff-product-editor-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !mediaUploading && !productSaving) void closeEditor()
        }}>
          <section
            className="admin-product-dialog staff-product-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-product-editor-title"
          >
            <button type="button" className="modal-close" disabled={mediaUploading || productSaving} onClick={() => void closeEditor()} aria-label="Close product editor"><Icon name="close" /></button>
            <span className="eyebrow">Product details</span>
            <h2 id="staff-product-editor-title">Edit Product</h2>
            <div className="admin-product-form">
              <label>
                Product name
                <input value={editingDraft.name} onChange={(event) => setEditingDraft({ ...editingDraft, name: event.target.value })} />
              </label>
              <label>
                Category
                <select value={editingDraft.category} onChange={(event) => setEditingDraft({ ...editingDraft, category: event.target.value })}>
                  {[...new Set([...categoryNames, editingDraft.category])].map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </label>
              <label className="full">
                Description
                <textarea rows={3} value={editingDraft.description} onChange={(event) => setEditingDraft({ ...editingDraft, description: event.target.value })} />
              </label>
              <label>
                Price
                <input type="number" min="0" step="0.01" value={editingDraft.price} onChange={(event) => setEditingDraft({ ...editingDraft, price: Math.max(0, Number(event.target.value)) })} />
              </label>
              <label>
                Stock quantity
                <input type="number" min="0" step="1" value={editingDraft.stock ?? ""} onChange={(event) => setEditingDraft({ ...editingDraft, stock: event.target.value === "" ? undefined : Math.max(0, Number(event.target.value)) })} />
              </label>
              <label className="full">
                Flavors or variants
                <input value={(editingDraft.flavors || []).join(", ")} onChange={(event) => setEditingDraft({ ...editingDraft, flavors: event.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} />
              </label>
              <div className="product-image-upload full">
                <div className="product-image-preview"><img src={safeProductImage(editingDraft.image)} alt="Product preview" /></div>
                <label>
                  Product image
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
                      setProductError("Choose a JPG, PNG, or WebP image up to 2 MB.")
                      return
                    }
                    const reader = new FileReader()
                    reader.onload = () => setEditingDraft((current) => current ? { ...current, image: String(reader.result) } : current)
                    reader.onerror = () => setProductError("The selected image could not be read.")
                    reader.readAsDataURL(file)
                  }} />
                </label>
              </div>
              <label className="product-availability full">
                <input type="checkbox" checked={editingDraft.available !== false} onChange={(event) => setEditingDraft({ ...editingDraft, available: event.target.checked })} />
                Available in the customer menu
              </label>
              <div className="full">
                <ProductMediaEditor
                  productId={editingProduct.id}
                  media={editingDraft.media || []}
                  persistedPaths={(editingProduct.media || []).flatMap((item) => item?.path ? [item.path] : [])}
                  disabled={productSaving || developmentPreview}
                  onBusyChange={setMediaUploading}
                  onChange={(media) => setEditingDraft((current) => {
                    if (!current) return current
                    return {
                      ...current,
                      media,
                      image: media.find((item) => item?.kind === "image")?.url || current.image,
                    }
                  })}
                />
              </div>
            </div>
            {productError && <p className="admin-form-error" role="alert">{productError}</p>}
            <div className="admin-dialog-actions">
              <Button variant="ghost" disabled={productSaving || mediaUploading || developmentPreview} onClick={() => void removeProduct()}>Remove product</Button>
              <Button variant="secondary" disabled={productSaving || mediaUploading} onClick={() => void closeEditor()}>Cancel</Button>
              <Button disabled={productSaving || mediaUploading || developmentPreview} onClick={() => void saveProduct()}>{productSaving ? "Saving…" : "Save product"}</Button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
