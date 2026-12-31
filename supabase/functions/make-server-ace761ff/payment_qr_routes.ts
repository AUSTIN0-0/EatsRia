import type { Hono } from "npm:hono"

const PREFIX = "/make-server-ace761ff"
const BUCKET = "payment-qr-codes"
const MAX_FILE_BYTES = 2 * 1024 * 1024

const METHODS = ["gcash", "metrobank", "maribank"] as const
type PaymentQrMethod = (typeof METHODS)[number]

const IMAGE_TYPES: Record<string, { extension: string; signature: (bytes: Uint8Array) => boolean }> = {
  "image/jpeg": {
    extension: "jpg",
    signature: (bytes) => bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
  },
  "image/png": {
    extension: "png",
    signature: (bytes) =>
      [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value),
  },
  "image/webp": {
    extension: "webp",
    signature: (bytes) =>
      bytes.length >= 12 &&
      new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
      new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP",
  },
}

type RouteDependencies = {
  adminClient: () => any
  requireAdmin: (context: any) => Promise<any>
  readPath: (method: PaymentQrMethod) => Promise<string>
  savePath: (method: PaymentQrMethod, path: string) => Promise<string>
}

const parseMethod = (value: string): PaymentQrMethod | null =>
  METHODS.includes(value as PaymentQrMethod) ? (value as PaymentQrMethod) : null

const isPaymentQrPath = (path: string, method: PaymentQrMethod) =>
  new RegExp(
    `^payment-methods/${method}/[0-9a-f-]{36}\\.(?:jpg|png|webp)$`,
    "i",
  ).test(path)

export function registerPaymentQrRoutes(
  app: Hono,
  { adminClient, requireAdmin, readPath, savePath }: RouteDependencies,
) {
  app.post(`${PREFIX}/admin/store/payment-qr/:method`, async (c) => {
    const auth = await requireAdmin(c)
    if ("response" in auth) return auth.response

    const method = parseMethod(c.req.param("method"))
    if (!method) return c.json({ error: "Choose a supported payment method." }, 400)

    let form: FormData
    try {
      form = await c.req.formData()
    } catch {
      return c.json({ error: "A valid QR image upload is required." }, 400)
    }

    const file = form.get("file")
    if (!(file instanceof File) || file.size === 0) {
      return c.json({ error: "Choose a QR image to upload." }, 400)
    }

    const imageType = IMAGE_TYPES[file.type]
    if (!imageType) {
      return c.json({ error: "QR images must be JPG, PNG, or WebP." }, 400)
    }
    if (file.size > MAX_FILE_BYTES) {
      return c.json({ error: "QR images must be 2 MB or smaller." }, 413)
    }

    let bytes: Uint8Array
    try {
      bytes = new Uint8Array(await file.arrayBuffer())
    } catch {
      return c.json({ error: "The selected QR image could not be read." }, 400)
    }
    if (!imageType.signature(bytes)) {
      return c.json({ error: "The selected file does not match its image format." }, 400)
    }

    let oldPath: string
    try {
      oldPath = await readPath(method)
    } catch (error) {
      console.error("Payment QR metadata lookup failed.", error)
      return c.json({ error: "Payment QR settings could not be loaded." }, 503)
    }

    const path = `payment-methods/${method}/${crypto.randomUUID()}.${imageType.extension}`
    const storage = adminClient().storage.from(BUCKET)
    const uploaded = await storage.upload(path, bytes, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    })
    if (uploaded.error) {
      console.error("Payment QR upload failed.", uploaded.error.message)
      return c.json({ error: "The QR image could not be uploaded. Please try again." }, 503)
    }

    try {
      await savePath(method, path)
    } catch (error) {
      const cleanup = await storage.remove([path])
      if (cleanup.error) {
        console.error("Payment QR rollback cleanup failed.", cleanup.error.message)
      }
      console.error("Payment QR settings update failed.", error)
      return c.json({ error: "The QR image was uploaded but its payment settings could not be saved." }, 503)
    }

    if (oldPath && isPaymentQrPath(oldPath, method)) {
      const cleanup = await storage.remove([oldPath])
      if (cleanup.error) {
        console.error("Previous payment QR cleanup failed.", cleanup.error.message)
        return c.json({
          path,
          warning: "The new QR was saved, but the previous QR image could not be removed.",
        })
      }
    }

    return c.json({ path })
  })

  app.delete(`${PREFIX}/admin/store/payment-qr/:method`, async (c) => {
    const auth = await requireAdmin(c)
    if ("response" in auth) return auth.response

    const method = parseMethod(c.req.param("method"))
    if (!method) return c.json({ error: "Choose a supported payment method." }, 400)

    let oldPath: string
    try {
      oldPath = await readPath(method)
      await savePath(method, "")
    } catch (error) {
      console.error("Payment QR settings removal failed.", error)
      return c.json({ error: "The payment QR setting could not be removed." }, 503)
    }

    if (oldPath && isPaymentQrPath(oldPath, method)) {
      const cleanup = await adminClient().storage.from(BUCKET).remove([oldPath])
      if (cleanup.error) {
        console.error("Payment QR cleanup failed.", cleanup.error.message)
        return c.json({
          success: true,
          warning: "The QR was removed from checkout, but its image could not be deleted.",
        })
      }
    }

    return c.json({ success: true })
  })
}
