import type { Hono } from "npm:hono"

const PREFIX = "/make-server-ace761ff"

const PRODUCT_MEDIA_BUCKET = "product-media"

const MAX_MEDIA_BYTES = 10 * 1024 * 1024

const MEDIA_TYPES: Record<string, {
  extension: string
  kind: "image" | "video"
}> = {
  "image/jpeg": { extension: "jpg", kind: "image" },

  "image/png": { extension: "png", kind: "image" },

  "image/gif": { extension: "gif", kind: "image" },

  "video/mp4": { extension: "mp4", kind: "video" },
}

type RouteDependencies = {
  adminClient: () => any

  requireOperations: (context: any) => Promise<any>

  readCatalog: () => Promise<any[]>
}

function validMediaFile(bytes: Uint8Array, contentType: string): boolean {
  if (contentType === "image/png") {
    return [137, 80, 78, 71, 13, 10, 26, 10].every(
      (value, index) => bytes[index] === value,
    )
  }

  if (contentType === "image/jpeg") {
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  }

  if (contentType === "image/gif") {
    const signature = new TextDecoder().decode(bytes.slice(0, 6))

    return signature === "GIF87a" || signature === "GIF89a"
  }

  return (
    contentType === "video/mp4" &&
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(4, 8)) === "ftyp"
  )
}

function mediaPathBelongsToProduct(path: string, productId: number): boolean {
  return new RegExp(
    `^products/${productId}/slot-[0-3]/[0-9a-f-]{36}\\.(?:jpg|png|gif|mp4)$`,

    "i",
  ).test(path)
}

export function registerProductMediaRoutes(
  app: Hono,

  { adminClient, requireOperations, readCatalog }: RouteDependencies,
) {
  app.post(
    `${PREFIX}/admin/store/products/:productId/media/:slot`,
    async (c) => {
      const auth = await requireOperations(c)

      if ("response" in auth) return auth.response

      const productId = Number(c.req.param("productId"))

      const slot = Number(c.req.param("slot"))

      if (
        !Number.isSafeInteger(productId) ||
        productId <= 0 ||
        !Number.isInteger(slot) ||
        slot < 0 ||
        slot > 3
      ) {
        return c.json({ error: "Choose a valid product and media slot." }, 400)
      }

      let form: FormData

      try {
        form = await c.req.formData()
      } catch {
        return c.json({ error: "A valid media upload is required." }, 400)
      }

      const file = form.get("file")

      if (!(file instanceof File) || file.size === 0) {
        return c.json({ error: "Choose a media file to upload." }, 400)
      }

      const mediaType = MEDIA_TYPES[file.type]

      if (!mediaType) {
        return c.json({ error: "Choose a JPG, PNG, GIF, or MP4 file." }, 400)
      }

      if (file.size > MAX_MEDIA_BYTES) {
        return c.json({ error: "Product media must be 10 MB or smaller." }, 413)
      }

      let products: any[]

      try {
        products = await readCatalog()
      } catch (error) {
        console.error("Product media catalog lookup failed.", error)

        return c.json(
          { error: "The product catalog could not be checked for upload." },
          503,
        )
      }

      if (!products.some((product) => Number(product.id) === productId)) {
        return c.json({ error: "Product not found." }, 404)
      }

      let bytes: Uint8Array

      try {
        bytes = new Uint8Array(await file.arrayBuffer())
      } catch {
        return c.json(
          { error: "The selected media file could not be read." },
          400,
        )
      }

      if (!validMediaFile(bytes, file.type)) {
        return c.json(
          { error: "The selected file does not match its media format." },
          400,
        )
      }

      const path = `products/${productId}/slot-${slot}/${crypto.randomUUID()}.${mediaType.extension}`

      const { error } = await adminClient()

        .storage.from(PRODUCT_MEDIA_BUCKET)

        .upload(path, bytes, {
          contentType: file.type,

          cacheControl: "31536000",

          upsert: false,
        })

      if (error) {
        console.error("Product media upload failed.", error.message)

        return c.json(
          { error: "Product media could not be uploaded. Please try again." },
          503,
        )
      }

      const { data } = adminClient()
        .storage.from(PRODUCT_MEDIA_BUCKET)
        .getPublicUrl(path)

      return c.json({
        media: {
          url: data.publicUrl,

          path,

          kind: mediaType.kind,
        },
      })
    },
  )

  app.delete(`${PREFIX}/admin/store/products/:productId/media`, async (c) => {
    const auth = await requireOperations(c)

    if ("response" in auth) return auth.response

    const productId = Number(c.req.param("productId"))

    if (!Number.isSafeInteger(productId) || productId <= 0) {
      return c.json({ error: "Choose a valid product." }, 400)
    }

    let data: unknown

    try {
      data = await c.req.json()
    } catch {
      return c.json(
        { error: "A valid media cleanup request is required." },
        400,
      )
    }

    if (
      !data ||
      typeof data !== "object" ||
      !("paths" in data) ||
      !Array.isArray(data.paths)
    ) {
      return c.json({ error: "A list of media paths is required." }, 400)
    }

    const paths = [
      ...new Set(
        data.paths.filter((path): path is string => typeof path === "string"),
      ),
    ]

    if (paths.some((path) => !mediaPathBelongsToProduct(path, productId))) {
      return c.json(
        { error: "The media path does not belong to this product." },
        400,
      )
    }

    let catalog: any[]

    try {
      catalog = await readCatalog()
    } catch (error) {
      console.error("Product media cleanup catalog lookup failed.", error)

      return c.json(
        { error: "The product catalog could not be checked for media usage." },
        503,
      )
    }

    const stillReferenced = new Set(
      catalog.flatMap((product) =>
        Array.isArray(product.media)
          ? product.media.flatMap((media: any) =>
              typeof media?.path === "string" ? [media.path] : [],
            )
          : [],
      ),
    )

    const unusedPaths = paths.filter((path) => !stillReferenced.has(path))

    if (!unusedPaths.length) return c.json({ success: true })

    const { error } = await adminClient()

      .storage.from(PRODUCT_MEDIA_BUCKET)

      .remove(unusedPaths)

    if (error) {
      console.error("Unused product media cleanup failed.", error.message)

      return c.json(
        { error: "Unused product media could not be removed." },
        503,
      )
    }

    return c.json({ success: true })
  })
}
