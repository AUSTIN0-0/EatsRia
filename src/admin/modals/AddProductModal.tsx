import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function AddProductModal({ d }: { d: AdminCtx }) {
  const {
    addProductOpen,
    categoryNames,
    createProduct,
    productDraft,
    productError,
    productSaving,
    setAddProductOpen,
    setProductDraft,
    setProductError,
  } = d

  return (
    <>
      {addProductOpen && (
        <div className="overlay">
          <section className="admin-product-dialog">
            <button
              className="modal-close"
              onClick={() => setAddProductOpen(false)}
              aria-label="Close add product"
            >
              <Icon name="close" />
            </button>
            <span className="eyebrow">Inventory management</span>
            <h2>Add Product</h2>
            <div className="admin-product-form">
              <label>
                Product Name
                <input
                  value={productDraft.name}
                  onChange={(event) =>
                    setProductDraft({ ...productDraft, name: event.target.value })
                  }
                />
              </label>
              <label>
                Existing Category
                <select
                  value={productDraft.category}
                  onChange={(event) =>
                    setProductDraft({
                      ...productDraft,
                      category: event.target.value,
                      newCategory: "",
                    })
                  }
                >
                  <option value="">Select category</option>
                  {categoryNames.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>
              <label className="full">
                Or Create Category
                <input
                  value={productDraft.newCategory}
                  placeholder="Enter a new category name"
                  onChange={(event) =>
                    setProductDraft({ ...productDraft, newCategory: event.target.value })
                  }
                />
              </label>
              <label className="full">
                Description
                <textarea
                  rows={4}
                  value={productDraft.description}
                  onChange={(event) =>
                    setProductDraft({ ...productDraft, description: event.target.value })
                  }
                />
              </label>
              <label>
                Price
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={productDraft.price}
                  onChange={(event) =>
                    setProductDraft({ ...productDraft, price: event.target.value })
                  }
                />
              </label>
              <label>
                Stock Quantity
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={productDraft.stock}
                  placeholder="Optional"
                  onChange={(event) =>
                    setProductDraft({ ...productDraft, stock: event.target.value })
                  }
                />
              </label>
              <label className="full">
                Available Flavors or Variants
                <input
                  value={productDraft.flavors}
                  placeholder="Vanilla, Chocolate, Ube"
                  onChange={(event) =>
                    setProductDraft({ ...productDraft, flavors: event.target.value })
                  }
                />
              </label>
              <div className="product-image-upload full">
                <div className="product-image-preview">
                  <img
                    src={productDraft.image || "/assets/shop/floral-cake.jpg"}
                    alt="Product preview"
                  />
                </div>
                <label>
                  Product Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (!file) return
                      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                        setProductError("Please choose a JPG, PNG, or WebP product image.")
                        return
                      }
                      if (file.size > 2 * 1024 * 1024) {
                        setProductError("Product images must be 2 MB or smaller.")
                        return
                      }
                      const reader = new FileReader()
                      reader.onload = () =>
                        setProductDraft((current) => ({ ...current, image: String(reader.result) }))
                      reader.onerror = () =>
                        setProductError("The selected image could not be read.")
                      reader.readAsDataURL(file)
                    }}
                  />
                  <small>JPG, PNG, or WebP · up to 2 MB</small>
                  <small>After saving, edit the product to add its four customer gallery images or videos.</small>
                </label>
              </div>
              <label className="product-availability full">
                <input
                  type="checkbox"
                  checked={productDraft.available}
                  onChange={(event) =>
                    setProductDraft({ ...productDraft, available: event.target.checked })
                  }
                />
                Available in the customer menu
              </label>
            </div>
            {productError && <p className="admin-form-error">{productError}</p>}
            <div className="admin-dialog-actions">
              <Button variant="secondary" onClick={() => setAddProductOpen(false)}>
                Cancel
              </Button>
              <Button onClick={createProduct} disabled={productSaving}>
                {productSaving ? "Saving Product…" : "Save Product"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
