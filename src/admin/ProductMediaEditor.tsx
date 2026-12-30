import { useState } from "react"

import { apiRequest } from "../lib/backend"

import type { ProductMedia } from "../types"

const MEDIA_LIMIT = 10 * 1024 * 1024

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/gif", "video/mp4"]

export async function removeUnusedProductMedia(
  productId: number,
  paths: string[],
) {
  if (!paths.length) return

  await apiRequest(`/admin/store/products/${productId}/media`, {
    method: "DELETE",

    body: JSON.stringify({ paths }),
  })
}

export function ProductMediaEditor({
  productId,

  media,

  persistedPaths,

  disabled,

  onBusyChange,

  onChange,
}: {
  productId: number

  media: (ProductMedia | null)[]

  persistedPaths: string[]

  disabled: boolean

  onBusyChange: (busy: boolean) => void

  onChange: (media: (ProductMedia | null)[]) => void
}) {
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null)

  const [error, setError] = useState("")

  const setSlot = (slot: number, value: ProductMedia | null) => {
    const next = Array.from({ length: 4 }, (_, index) => media[index] || null)

    next[slot] = value

    onChange(next)
  }

  const removeTemporaryMedia = async (
    item: ProductMedia | null | undefined,
  ) => {
    if (item && !persistedPaths.includes(item.path)) {
      await removeUnusedProductMedia(productId, [item.path])
    }
  }

  const clearSlot = async (slot: number, item: ProductMedia) => {
    setError("")

    setUploadingSlot(slot)

    onBusyChange(true)

    try {
      await removeTemporaryMedia(item)

      setSlot(slot, null)
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? removeError.message
          : "Unused product media could not be removed.",
      )
    } finally {
      setUploadingSlot(null)

      onBusyChange(false)
    }
  }

  const upload = async (slot: number, file: File) => {
    setError("")

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Choose a JPG, PNG, GIF, or MP4 file.")

      return
    }

    if (file.size === 0 || file.size > MEDIA_LIMIT) {
      setError(
        "Product media must be larger than 0 bytes and 10 MB or smaller.",
      )

      return
    }

    const form = new FormData()

    form.append("file", file)

    setUploadingSlot(slot)

    onBusyChange(true)

    try {
      const result = await apiRequest<{ media: ProductMedia }>(
        `/admin/store/products/${productId}/media/${slot}`,

        { method: "POST", body: form },
      )

      setSlot(slot, result.media)

      try {
        await removeTemporaryMedia(media[slot])
      } catch {
        setError(
          "New media uploaded, but an unused previous upload could not be removed.",
        )
      }
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Product media could not be uploaded.",
      )
    } finally {
      setUploadingSlot(null)

      onBusyChange(false)
    }
  }

  return (
    <section
      className="product-media-editor"
      aria-label="Product gallery media"
    >
      <header>
        <div>
          <strong>Product gallery</strong>
          <p>
            Publicly shown on the storefront. Upload up to four JPG, PNG, GIF, or MP4 files, max 10 MB each.
          </p>
        </div>
        <span>{media.filter(Boolean).length} / 4</span>
      </header>
      <div className="product-media-editor-grid">
        {Array.from({ length: 4 }, (_, slot) => {
          const item = media[slot]

          const busy = uploadingSlot === slot

          return (
            <article key={slot}>
              <div className="product-media-editor-preview">
                {item?.kind === "video" ? (
                  <video
                    src={item.url}
                    muted
                    playsInline
                    controls
                    preload="metadata"
                  />
                ) : item ? (
                  <img
                    src={item.url}
                    alt={`Product gallery slot ${slot + 1}`}
                  />
                ) : (
                  <span>{String(slot + 1).padStart(2, "0")}</span>
                )}
              </div>
              <strong>Gallery media {slot + 1}</strong>
              <label className="product-media-upload-button">
                {busy
                  ? item
                    ? "Working…"
                    : "Uploading…"
                  : item
                    ? "Replace media"
                    : "Add media"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,video/mp4"
                  aria-label={`Upload media for gallery slot ${slot + 1}`}
                  disabled={disabled || uploadingSlot !== null}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0]

                    event.currentTarget.value = ""

                    if (file) void upload(slot, file)
                  }}
                />
              </label>
              {item && (
                <button
                  type="button"
                  className="product-media-clear"
                  disabled={disabled || uploadingSlot !== null}
                  onClick={() => void clearSlot(slot, item)}
                >
                  Remove
                </button>
              )}
            </article>
          )
        })}
      </div>
      {error && (
        <p className="product-media-editor-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
