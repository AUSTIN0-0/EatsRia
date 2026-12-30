import { bodyLimit } from "npm:hono/body-limit"
import type { Hono } from "npm:hono"

const PREFIX = "/make-server-ace761ff"
const BUCKET = "order-reference-images"
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const GUEST_TOKEN_PATTERN = /^[0-9a-f-]{72}$/i
const IMAGE_PATH_PATTERN =
  /^(?:customers\/[0-9a-f-]{36}|guests\/[a-f0-9]{64})\/[0-9a-f-]{36}\.(?:jpg|png)$/i

type RouteDependencies = {
  adminClient: () => any
  requireUser: (context: any) => Promise<any>
  requireOperations: (context: any) => Promise<any>
  resolveReferencePath: (
    userId: string,
    orderId: string,
    lineNumber: number,
  ) => Promise<string | null>
  isReferenceImageAttached: (path: string) => Promise<boolean>
  sha256: (value: string) => Promise<string>
}

function isValidImage(bytes: Uint8Array, contentType: string): boolean {
  if (contentType === "image/png") {
    return [137, 80, 78, 71, 13, 10, 26, 10].every(
      (value, index) => bytes[index] === value,
    )
  }
  return contentType === "image/jpeg" &&
    bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
}

export function registerOrderReferenceRoutes(app: Hono, {
  adminClient,
  requireUser,
  requireOperations,
  resolveReferencePath,
  isReferenceImageAttached,
  sha256,
}: RouteDependencies) {
  app.use(`${PREFIX}/orders/reference-images`, bodyLimit({
    maxSize: 11 * 1024 * 1024,
    onError: (c) => c.json({ error: "Reference images must be 10 MB or smaller." }, 413),
  }))

  app.post(`${PREFIX}/orders/reference-images`, async (c) => {
    const auth = await requireUser(c)
    const guestToken = c.req.header("X-Guest-Order-Token") || ""
    let ownerPrefix: string

    if (!("response" in auth)) {
      if (auth.profile.role !== "CUSTOMER") {
        return c.json({ error: "Only customers can upload order reference images." }, 403)
      }
      ownerPrefix = `customers/${auth.user.id}`
    } else {
      if (!GUEST_TOKEN_PATTERN.test(guestToken)) return auth.response
      ownerPrefix = `guests/${await sha256(guestToken)}`
    }

    let form: FormData
    try {
      form = await c.req.formData()
    } catch {
      return c.json({ error: "Choose a JPG or PNG reference image." }, 400)
    }

    const file = form.get("image")
    if (!(file instanceof File) || file.size === 0) {
      return c.json({ error: "Choose a JPG or PNG reference image." }, 400)
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      return c.json({ error: "Reference images must be JPG or PNG files." }, 400)
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return c.json({ error: "Reference images must be 10 MB or smaller." }, 413)
    }

    let bytes: Uint8Array
    try {
      bytes = new Uint8Array(await file.arrayBuffer())
    } catch {
      return c.json({ error: "The selected reference image could not be read." }, 400)
    }
    if (!isValidImage(bytes, file.type)) {
      return c.json({ error: "The selected file does not match its image format." }, 400)
    }

    const extension = file.type === "image/png" ? "png" : "jpg"
    const path = `${ownerPrefix}/${crypto.randomUUID()}.${extension}`
    const { error } = await adminClient().storage.from(BUCKET).upload(path, bytes, {
      contentType: file.type,
      upsert: false,
    })
    if (error) {
      console.error("Order reference image upload failed.", error.message)
      return c.json({ error: "The reference image could not be uploaded. Please try again." }, 503)
    }
    return c.json({ referenceImagePath: path, referenceName: file.name })
  })

  app.delete(`${PREFIX}/orders/reference-images`, async (c) => {
    const auth = await requireUser(c)
    const guestToken = c.req.header("X-Guest-Order-Token") || ""
    let ownerPrefix: string

    if (!("response" in auth)) {
      if (auth.profile.role !== "CUSTOMER") {
        return c.json({ error: "Only customers can remove order reference images." }, 403)
      }
      ownerPrefix = `customers/${auth.user.id}/`
    } else {
      if (!GUEST_TOKEN_PATTERN.test(guestToken)) return auth.response
      ownerPrefix = `guests/${await sha256(guestToken)}/`
    }

    let data: { referenceImagePath?: unknown }
    try {
      data = await c.req.json()
    } catch {
      return c.json({ error: "A valid reference image is required." }, 400)
    }
    const path = String(data.referenceImagePath || "")
    if (!IMAGE_PATH_PATTERN.test(path) || !path.startsWith(ownerPrefix)) {
      return c.json({ error: "Reference image not found." }, 404)
    }
    let attached: boolean
    try {
      attached = await isReferenceImageAttached(path)
    } catch (error) {
      console.error("Order reference attachment check failed.", error)
      return c.json({ error: "The reference image could not be checked before removal." }, 503)
    }
    if (attached) {
      return c.json({ error: "A reference image attached to an order cannot be removed." }, 409)
    }

    const { error } = await adminClient().storage.from(BUCKET).remove([path])
    if (error) {
      console.error("Order reference image removal failed.", error.message)
      return c.json({ error: "The reference image could not be removed." }, 503)
    }
    return c.json({ success: true })
  })

  app.get(
    `${PREFIX}/admin/orders/:userId/:orderId/reference-image/:lineNumber`,
    async (c) => {
      const auth = await requireOperations(c)
      if ("response" in auth) return auth.response
      const lineNumber = Number(c.req.param("lineNumber"))
      if (!Number.isInteger(lineNumber) || lineNumber < 1) {
        return c.json({ error: "Reference image not found." }, 404)
      }

      let path: string | null
      try {
        path = await resolveReferencePath(
          c.req.param("userId"),
          c.req.param("orderId"),
          lineNumber,
        )
      } catch (error) {
        console.error("Order reference lookup failed.", error)
        return c.json({ error: "The order reference image could not be checked." }, 503)
      }
      if (!path || !IMAGE_PATH_PATTERN.test(path)) {
        return c.json({ error: "No reference image is attached to this order item." }, 404)
      }

      const { data, error } = await adminClient()
        .storage.from(BUCKET).createSignedUrl(path, 5 * 60)
      if (error || !data?.signedUrl) {
        console.error("Order reference image could not be opened.", error?.message)
        return c.json({ error: "The reference image could not be opened." }, 503)
      }
      return c.json({ url: data.signedUrl, expiresIn: 5 * 60 })
    },
  )
}
