import { bodyLimit } from "npm:hono/body-limit";
import type { Hono } from "npm:hono";

const PREFIX = "/make-server-ace761ff";
const PAYMENT_PROOF_BUCKET = "payment-proofs";
const MAX_PAYMENT_PROOF_BYTES = 2 * 1024 * 1024;
const GUEST_TOKEN_PATTERN = /^[0-9a-f-]{72}$/i;
const CHECKOUT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REFERENCE_IMAGE_PATTERN =
  /^guests\/([a-f0-9]{64})\/[0-9a-f-]{36}\.(?:jpg|png)$/i;
const PAYMENT_METHODS = ["GCash", "Metrobank", "Maribank", "COD/COP"];
const FULFILLMENTS = ["Delivery", "Personal Pickup"];
const COURIERS = [
  "Grab",
  "inDrive",
  "Lalamove",
  "JoyRide",
  "EATS Ria Delivery",
  "Not applicable",
];

type RouteDependencies = {
  adminClient: () => any;
  get: (key: string) => Promise<any>;
  sha256: (value: string) => Promise<string>;
  isPaterosDelivery: (data: {
    address?: unknown;
    deliveryCity?: unknown;
    fulfillment?: unknown;
  }) => boolean;
  parseImageData: (
    value: unknown,
    maxBytes: number,
  ) => {
    bytes: Uint8Array;
    contentType: string;
    extension: string;
  } | null;
};

const bounded = (value: unknown, maxLength: number) =>
  String(value ?? "").replace(/[\u0000-\u001f]/g, "").slice(0, maxLength);
const validContact = (value: unknown) => /^\d{11}$/.test(String(value ?? ""));
const validEmail = (value: unknown) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim());
const required = (data: Record<string, unknown>, fields: string[]) =>
  fields.filter((field) => !String(data[field] ?? "").trim());

export function registerKvGuestOrderRoutes(
  app: Hono,
  {
    adminClient,
    get,
    sha256,
    isPaterosDelivery,
    parseImageData,
  }: RouteDependencies,
) {
  app.use(`${PREFIX}/guest/orders`, bodyLimit({
    maxSize: 3 * 1024 * 1024,
    onError: (c) => c.json({ error: "The guest order request is too large." }, 413),
  }));

  const readGuestOrder = async (orderId: string, guestTokenHash: string) =>
    await adminClient().rpc("eats_ria_get_kv_guest_order", {
      p_order_id: orderId,
      p_guest_token_hash: guestTokenHash,
    });

  app.post(`${PREFIX}/guest/orders`, async (c) => {
    if (Deno.env.get("EATS_RIA_ENABLE_GUEST_ORDERS") !== "true") {
      return c.json({ error: "Guest checkout is temporarily unavailable." }, 503);
    }

    let data: Record<string, any>;
    try {
      const parsed = await c.req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return c.json({ error: "A valid guest order is required." }, 400);
      }
      data = parsed;
    } catch {
      return c.json({ error: "A valid guest order is required." }, 400);
    }

    const missing = required(data, [
      "customerName",
      "contact",
      "email",
      "preferredDate",
      "preferredTime",
      "paymentMethod",
      "fulfillment",
      "fulfillmentInfo",
      "checkoutRequestId",
      "guestAccessToken",
    ]);
    if (
      missing.length ||
      !Array.isArray(data.items) ||
      data.items.length < 1 ||
      data.items.length > 20 ||
      !validContact(data.contact) ||
      !validEmail(data.email) ||
      !PAYMENT_METHODS.includes(String(data.paymentMethod)) ||
      !FULFILLMENTS.includes(String(data.fulfillment)) ||
      !COURIERS.includes(String(data.courier)) ||
      !CHECKOUT_ID_PATTERN.test(String(data.checkoutRequestId)) ||
      !GUEST_TOKEN_PATTERN.test(String(data.guestAccessToken))
    ) {
      return c.json({ error: "Valid guest order details and items are required." }, 400);
    }

    if (
      bounded(data.customerName, 121).length > 120 ||
      bounded(data.email, 255).length > 254 ||
      bounded(data.address, 501).length > 500 ||
      bounded(data.fulfillmentInfo, 501).length > 500 ||
      bounded(data.notes, 2001).length > 2000
    ) {
      return c.json({ error: "One or more guest order fields are too long." }, 400);
    }
    if (data.fulfillment === "Delivery" && !String(data.address || "").trim()) {
      return c.json({ error: "A delivery address is required." }, 400);
    }
    const orderType = data.orderType ?? "REGULAR";
    if (data.paymentMethod === "COD/COP") {
      const settings = await get("business-settings") || {};
      if (settings.cod !== true) {
        return c.json({ error: "COD/COP is currently unavailable." }, 400);
      }
      if (
        settings.paterosDelivery !== true ||
        orderType !== "REGULAR" ||
        !isPaterosDelivery(data)
      ) {
        return c.json({
          error: "COD is available for regular delivery orders in Pateros only.",
        }, 400);
      }
    }
    if (orderType !== "REGULAR") {
      return c.json({ error: "Guest Rush checkout is not yet available." }, 400);
    }

    const preferredDate = String(data.preferredDate);
    const parsedDate = new Date(`${preferredDate}T00:00:00.000Z`);
    const earliestGuestDate = new Date(
      Date.now() + 8 * 60 * 60 * 1000 + 7 * 86400000,
    ).toISOString().slice(0, 10);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== preferredDate ||
      preferredDate < earliestGuestDate ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(data.preferredTime))
    ) {
      return c.json({
        error: "Regular guest orders require a valid schedule at least 7 days ahead.",
      }, 400);
    }

    const checkoutRequestId = String(data.checkoutRequestId).toLowerCase();
    const guestToken = String(data.guestAccessToken);
    const guestTokenHash = await sha256(guestToken);
    const ownerId = `guest-${guestTokenHash}`;
    const id = `EATS-${checkoutRequestId.replace(/-/g, "").toUpperCase()}`;
    const orderKey = `order:${ownerId}:${id}`;

    const existing = await adminClient().rpc("eats_ria_check_kv_guest_checkout", {
      p_checkout_request_id: checkoutRequestId.toLowerCase(),
      p_guest_token_hash: guestTokenHash,
    });
    if (existing.error) {
      console.error("Guest order idempotency lookup failed.", existing.error.code);
      return c.json({ error: "Guest checkout storage is unavailable. Apply the guest-order setup, then retry." }, 503);
    }
    if (existing.data?.state === "conflict") {
      return c.json({
        error: "This checkout request has already been used or its tracking access has expired.",
      }, 409);
    }
    if (existing.data?.state === "existing" && existing.data.order) {
      return c.json({
        order: existing.data.order,
        guestAccessToken: guestToken,
        trackingExpiresAt: existing.data.order.guestTrackingExpiresAt,
      });
    }
    if (existing.data?.state !== "new") {
      console.error("Guest order idempotency lookup returned an invalid result.");
      return c.json({ error: "Guest checkout could not be verified. Please retry." }, 503);
    }

    const referencePrefix = `guests/${guestTokenHash}/`;
    const catalog = await get("catalog");
    if (!Array.isArray(catalog) || !catalog.length) {
      return c.json({ error: "The store catalog has not been initialized on the server." }, 503);
    }
    const validatedItems = [];
    for (const submitted of data.items) {
      const product = catalog.find((item: any) => Number(item.id) === Number(submitted?.id));
      const quantity = Number(submitted?.quantity);
      if (
        !product ||
        product.available === false ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      ) {
        return c.json({ error: "One or more order items are invalid or unavailable." }, 409);
      }

      const referenceImagePath = String(submitted.referenceImagePath || "");
      const referenceMatch = referenceImagePath.match(REFERENCE_IMAGE_PATTERN);
      if (
        referenceImagePath &&
        (!referenceMatch ||
          referenceMatch[1].toLowerCase() !== guestTokenHash ||
          !referenceImagePath.startsWith(referencePrefix))
      ) {
        return c.json({ error: "A reference image does not belong to this checkout." }, 400);
      }

      const size = bounded(submitted.size || "6 inch", 80);
      const design = bounded(submitted.design || "Standard design", 80);
      const sizeFee = size.startsWith("8") ? 450 : size.startsWith("10") ? 850 : 0;
      const customizable = ["Minimalist Cake", "Number Cake", "Money Cake"]
        .some((category) => String(product.category || "").includes(category));
      const customizationFee = customizable
        ? design === "Fully customized"
          ? 500
          : design === "Personalized colors"
            ? 250
            : 150
        : 0;
      const price = Number(product.price) + sizeFee + customizationFee;
      if (!Number.isFinite(price) || price < 0) {
        return c.json({ error: "A selected product has invalid server pricing." }, 500);
      }

      validatedItems.push({
        id: product.id,
        name: bounded(product.name, 120),
        category: bounded(product.category, 120),
        description: String(product.description || ""),
        image: String(product.image || ""),
        available: product.available !== false,
        quantity,
        price,
        flavor: bounded(submitted.flavor || "Vanilla", 80),
        size,
        frosting: bounded(submitted.frosting || "Creamy Frosting", 80),
        design,
        message: bounded(submitted.message, 300),
        instructions: bounded(submitted.instructions, 1000),
        theme: bounded(submitted.theme, 200),
        colors: bounded(submitted.colors, 200),
        personalizedFor: bounded(submitted.personalizedFor, 200),
        cupcakeDesign: bounded(submitted.cupcakeDesign, 200),
        referenceName: bounded(submitted.referenceName, 255),
        referenceImagePath,
        customizationFee,
      });
    }

    const total = validatedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    if (!Number.isFinite(total) || total <= 0 || total > 1_000_000) {
      return c.json({ error: "The server-calculated order total is invalid." }, 400);
    }

    const paymentProofData = String(data.paymentProofData || "");
    const parsedPaymentProof = paymentProofData
      ? parseImageData(paymentProofData, MAX_PAYMENT_PROOF_BYTES)
      : null;
    if (paymentProofData && !parsedPaymentProof) {
      return c.json({ error: "Payment proof must be a JPG or PNG file up to 2 MB." }, 400);
    }
    if (data.paymentMethod !== "COD/COP" && !parsedPaymentProof) {
      return c.json({
        error: `A valid payment proof is required for ${data.paymentMethod}.`,
      }, 400);
    }

    const paymentProofPath = parsedPaymentProof
      ? `${ownerId}/${id}/payment-proof.${parsedPaymentProof.extension}`
      : "";

    const now = new Date().toISOString();
    const trackingExpiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    const order = {
      id,
      userId: ownerId,
      isGuest: true,
      customerName: bounded(data.customerName, 120),
      contact: String(data.contact),
      email: bounded(data.email, 254).toLowerCase(),
      address: bounded(data.address, 500),
      date: new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Manila",
      }).format(new Date()),
      preferredDate,
      preferredTime: String(data.preferredTime),
      items: validatedItems,
      total,
      orderType,
      paymentMethod: String(data.paymentMethod),
      paymentStatus: data.paymentMethod === "COD/COP" ? "COD/COP" : "FOR VERIFICATION",
      proofName: parsedPaymentProof
        ? bounded(data.proofName || "Payment proof", 255)
        : "",
      paymentProofPath,
      checkoutRequestId,
      guestTrackingExpiresAt: trackingExpiresAt,
      fulfillment: String(data.fulfillment),
      courier: String(data.courier),
      fulfillmentInfo: bounded(data.fulfillmentInfo, 500),
      status: data.paymentMethod === "COD/COP"
        ? "PENDING ADMIN CONFIRMATION"
        : "PENDING PAYMENT VERIFICATION",
      notes: bounded(data.notes, 2000),
      celebrantName: bounded(data.celebrantName, 120),
      celebrantAge: bounded(data.celebrantAge, 20),
      createdAt: now,
      updatedAt: now,
    };

    const forwarded = c.req.header("cf-connecting-ip") ||
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    const rateBucketHash = await sha256(
      `guest-order:${forwarded}:${String(data.email).trim().toLowerCase()}`,
    );
    const rateLimit = await adminClient().rpc("eats_ria_take_kv_guest_checkout_slot", {
      p_bucket_hash: rateBucketHash,
    });
    if (rateLimit.error) {
      console.error("Guest checkout rate-limit check failed.", rateLimit.error.code);
      return c.json({ error: "Guest checkout rate limiting is unavailable. Please retry." }, 503);
    }
    if (rateLimit.data !== true) {
      return c.json({
        error: "Too many guest checkout attempts. Please try again later.",
      }, 429);
    }

    if (parsedPaymentProof) {
      const uploaded = await adminClient()
        .storage
        .from(PAYMENT_PROOF_BUCKET)
        .upload(paymentProofPath, parsedPaymentProof.bytes, {
          contentType: parsedPaymentProof.contentType,
          upsert: true,
        });
      if (uploaded.error) {
        console.error("Guest payment proof upload failed.", uploaded.error.message);
        return c.json({
          error: "Payment proof could not be saved. The order was not created; retry this checkout.",
        }, 503);
      }
    }

    const created = await adminClient().rpc("eats_ria_create_kv_guest_order", {
      p_checkout_request_id: checkoutRequestId,
      p_guest_token_hash: guestTokenHash,
      p_bucket_hash: rateBucketHash,
      p_order_key: orderKey,
      p_order: order,
      p_expires_at: trackingExpiresAt,
    });

    if (created.error) {
      const reconciled = await readGuestOrder(id, guestTokenHash);
      if (reconciled.error) {
        console.error("Guest order status could not be reconciled.", reconciled.error.code);
        return c.json({
          error: "Checkout status could not be verified. Retry with the same checkout request ID and guest token.",
        }, 503);
      }
      if (reconciled.data) {
        return c.json({
          order: reconciled.data,
          guestAccessToken: guestToken,
          trackingExpiresAt: reconciled.data.guestTrackingExpiresAt,
        }, 200);
      }
      console.error("Guest order creation failed.", created.error.code);
      return c.json({
        error: "The order could not be confirmed. Retry with the same checkout request ID and guest token.",
      }, 503);
    }

    if (created.data?.error === "checkout_conflict") {
      return c.json({
        error: "This checkout request has already been used or its tracking access has expired.",
      }, 409);
    }
    if (!created.data?.order) {
      console.error("Guest order creation returned an invalid result.");
      return c.json({ error: "The order could not be confirmed. Retry this checkout." }, 503);
    }

    return c.json({
      order: created.data.order,
      guestAccessToken: guestToken,
      trackingExpiresAt,
    }, created.data.created ? 201 : 200);
  });

  app.get(`${PREFIX}/guest/orders/:orderId`, async (c) => {
    const token = c.req.header("X-Guest-Order-Token") || "";
    if (!GUEST_TOKEN_PATTERN.test(token)) {
      return c.json({ error: "A valid guest tracking token is required." }, 401);
    }
    const orderId = String(c.req.param("orderId") || "").toUpperCase();
    if (!/^EATS-[0-9A-F]{32}$/.test(orderId)) {
      return c.json({ error: "Order not found." }, 404);
    }

    const guestTokenHash = await sha256(token);
    const result = await readGuestOrder(orderId, guestTokenHash);
    if (result.error) {
      console.error("Guest order tracking lookup failed.", result.error.code);
      return c.json({ error: "Guest order tracking is temporarily unavailable." }, 503);
    }
    if (!result.data) return c.json({ error: "Order not found." }, 404);
    const { messages: _messages, ...order } = result.data;
    return c.json({ order });
  });
}
