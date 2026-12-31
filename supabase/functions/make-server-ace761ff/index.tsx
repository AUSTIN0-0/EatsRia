import { Hono } from "npm:hono";
import { bodyLimit } from "npm:hono/body-limit";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";
import {
  consumeCustomerChatRequest,
  generateCustomerChatReply,
} from "./ai_customer_chat.ts";
import { generateAnalyticsInsight } from "./ai_analytics.ts";
import { registerProductMediaRoutes } from "./product_media_routes.ts";
import { registerOrderReferenceRoutes } from "./order_reference_routes.ts";
import { registerRelationalRoutes } from "./relational_routes.tsx";
import { registerPaymentQrRoutes } from "./payment_qr_routes.ts";
import { registerKvGuestOrderRoutes } from "./kv_guest_order_routes.ts";
import { registerKvOrderWorkflowRoutes } from "./kv_order_workflow_routes.ts";
import {
  MAX_ORDER_MESSAGES,
  appendOrderActivity,
  createOrderActivity,
  orderStatusNotification,
} from "./order_workflow.ts";
import { isPaterosDelivery } from "./payment_policy.ts";

const PREFIX = "/make-server-ace761ff";
const app = new Hono();
const relationalBackendEnabled = Deno.env.get("EATS_RIA_DATA_BACKEND") === "relational";
const adminClient = () => createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

type AuthUser = { id: string; email?: string; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> };
type Profile = {
  userId: string;
  role: "CUSTOMER" | "STAFF" | "ADMIN";
  email: string;
  fullName: string;
  contact: string;
  photo?: string;
  active: boolean;
  termsAcceptedAt?: string;
  createdAt: string;
  updatedAt: string;
};

app.use("*", logger(console.log));
// Set the ALLOWED_ORIGINS secret (comma-separated, e.g. "https://your-site.netlify.app,http://localhost:5173")
// to restrict browser access to your own site. Unset = open ("*"), the previous behaviour.
const allowedOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "*")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
app.use("/*", cors({
  origin: allowedOrigins.includes("*")
    ? "*"
    : (origin: string) => (allowedOrigins.includes(origin) ? origin : ""),
  allowHeaders: ["Content-Type", "Authorization", "apikey", "X-Guest-Order-Token"],
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  exposeHeaders: ["Content-Length"],
  maxAge: 600,
}));
app.use(`${PREFIX}/ai/customer-chat`, bodyLimit({
  maxSize: 16 * 1024,
  onError: (c) => c.json({ error: "Chat request is too large." }, 413),
}));
app.use(`${PREFIX}/admin/store/products/*`, bodyLimit({
  maxSize: 11 * 1024 * 1024,
  onError: (c) => c.json({ error: "Product media must be 10 MB or smaller." }, 413),
}));
app.use(`${PREFIX}/admin/store/payment-qr/*`, bodyLimit({
  maxSize: 3 * 1024 * 1024,
  onError: (c) => c.json({ error: "QR image uploads must be 2 MB or smaller." }, 413),
}));

const body = async (c: any) => {
  try {
    return await c.req.json();
  } catch {
    return {};
  }
};

const sha256 = async (value: string) => {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const getUser = async (c: any): Promise<AuthUser | null> => {
  const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await adminClient().auth.getUser(token);
  return error || !data.user ? null : data.user as AuthUser;
};

const getProfile = async (userId: string): Promise<Profile | null> =>
  (await kv.get(`profile:${userId}`)) || null;

const requireUser = async (c: any) => {
  const user = await getUser(c);
  if (!user) return { response: c.json({ error: "Authentication required." }, 401) };
  let profile = await getProfile(user.id);
  if (!profile) {
    const now = new Date().toISOString();
    profile = {
      userId: user.id,
      role:
        user.app_metadata?.role === "ADMIN"
          ? "ADMIN"
          : user.app_metadata?.role === "STAFF"
            ? "STAFF"
            : "CUSTOMER",
      email: user.email || "",
      fullName: String(user.user_metadata?.full_name || user.user_metadata?.name || "Customer"),
      contact: String(user.user_metadata?.contact || ""),
      photo: String(user.user_metadata?.avatar_url || ""),
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    await kv.mset([`profile:${user.id}`, `addresses:${user.id}`, `cart:${user.id}`], [profile, [], []]);
  } else {
    const profileRole =
      profile.role === "ADMIN" || profile.role === "STAFF" ? profile.role : "CUSTOMER";
    if (user.app_metadata?.role !== profileRole) {
      const appMetadata = { ...(user.app_metadata || {}), role: profileRole };
      await adminClient().auth.admin.updateUserById(user.id, { app_metadata: appMetadata });
      user.app_metadata = appMetadata;
    }
  }
  if (!profile?.active) return { response: c.json({ error: "Account is inactive." }, 403) };
  return { user, profile };
};

const requireAdmin = async (c: any) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth;
  if (auth.profile.role !== "ADMIN") {
    return { response: c.json({ error: "Administrator access required." }, 403) };
  }
  return auth;
};

const requireOperations = async (c: any) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth;
  if (!["ADMIN", "STAFF"].includes(auth.profile.role)) {
    return { response: c.json({ error: "Operations access required." }, 403) };
  }
  return auth;
};

if (!relationalBackendEnabled) {
  registerProductMediaRoutes(app, {
    adminClient,
    requireOperations,
    readCatalog: async () => {
      const catalog = await kv.get("catalog");
      return Array.isArray(catalog) ? catalog : [];
    },
  });
  registerOrderReferenceRoutes(app, {
    adminClient,
    requireUser,
    requireOperations,
    sha256,
    resolveReferencePath: async (userId, orderId, lineNumber) => {
      const order = await kv.get(`order:${userId}:${orderId}`);
      return String(order?.items?.[lineNumber - 1]?.referenceImagePath || "") || null;
    },
    isReferenceImageAttached: async (path) => {
      const customerId = path.match(/^customers\/([0-9a-f-]{36})\//i)?.[1];
      const guestHash = path.match(/^guests\/([a-f0-9]{64})\//i)?.[1];
      const ownerId = customerId || (guestHash ? `guest-${guestHash}` : "");
      if (!ownerId) return false;
      const orders = await kv.getByPrefix(`order:${ownerId}:`);
      return orders.some((order: any) =>
        (order.items || []).some((item: any) => item.referenceImagePath === path)
      );
    },
  });
}

const required = (data: Record<string, unknown>, fields: string[]) =>
  fields.filter((field) => !String(data[field] ?? "").trim());
const validContact = (value: unknown) => /^\d{11}$/.test(String(value ?? ""));
const validEmail = (value: unknown) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim());
const contactError = "Contact number must contain exactly 11 digits. Numbers only.";
const ORDER_STATUSES = [
  "PENDING PAYMENT VERIFICATION",
  "PENDING ADMIN CONFIRMATION",
  "ORDER CONFIRMED",
  "PREPARING",
  "READY FOR PICKUP / DELIVERY",
  "OUT FOR DELIVERY",
  "COMPLETED",
  "CANCELLED",
] as const;
const ALLOWED_ORDER_TRANSITIONS: Record<string, string[]> = {
  "PENDING PAYMENT VERIFICATION": ["CANCELLED"],
  "PENDING ADMIN CONFIRMATION": ["CANCELLED"],
  "ORDER CONFIRMED": ["PREPARING", "CANCELLED"],
  "PREPARING": ["READY FOR PICKUP / DELIVERY", "CANCELLED"],
  "READY FOR PICKUP / DELIVERY": [
    "OUT FOR DELIVERY",
    "COMPLETED",
    "CANCELLED",
  ],
  "OUT FOR DELIVERY": ["COMPLETED"],
  "COMPLETED": [],
  "CANCELLED": [],
};
const PAYMENT_STATUSES = [
  "PENDING",
  "FOR VERIFICATION",
  "DOWNPAYMENT VERIFIED",
  "PAID",
  "FAILED",
  "REFUNDED",
  "COD/COP",
] as const;
const PAYMENT_METHODS = ["GCash", "Metrobank", "Maribank", "COD/COP"] as const;
const FULFILLMENT_METHODS = ["Delivery", "Personal Pickup"] as const;
const COURIERS = [
  "Grab",
  "inDrive",
  "Lalamove",
  "JoyRide",
  "EATS Ria Delivery",
  "Not applicable",
] as const;
 
const ADMIN_ORDER_EDIT_FIELDS = new Set([
  "customerName",
  "contact",
  "status",
  "paymentMethod",
  "paymentStatus",
  "fulfillment",
  "courier",
  "fulfillmentInfo",
  "notes",
]);

const PAYMENT_PROOF_BUCKET = "payment-proofs";
const MAX_PAYMENT_PROOF_BYTES = 2 * 1024 * 1024;
const MAX_REVIEW_PHOTO_BYTES = 2 * 1024 * 1024;
const CUSTOMER_REFERENCE_PATH = /^customers\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:jpg|png)$/i;
const reviewPhotoError = "Review photos must be JPG or PNG files up to 2 MB.";
const parseImageData = (value: unknown, maxBytes: number) => {
  const match = String(value || "").match(
    /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/,
  );
  if (!match) return null;
  const encoded = match[2];
  const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
  if (Math.floor(encoded.length * 3 / 4) - padding > maxBytes) {
    return null;
  }
  try {
    const decoded = atob(encoded);
    const bytes = Uint8Array.from(decoded, (character) =>
      character.charCodeAt(0)
    );
    const validSignature = match[1] === "image/png"
      ? [137, 80, 78, 71, 13, 10, 26, 10].every(
        (byte, index) => bytes[index] === byte
      )
      : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    return validSignature
      ? {
        bytes,
        contentType: match[1],
        extension: match[1] === "image/png" ? "png" : "jpg",
      }
      : null;
  } catch {
    return null;
  }
};
const validReviewPhoto = (value: unknown) =>
  !String(value || "") ||
  Boolean(parseImageData(value, MAX_REVIEW_PHOTO_BYTES));
const orderResponse = (order: any) => {
  const {
    paymentProofUrl: _paymentProofUrl,
    messages: _messages,
    ...safeOrder
  } = order || {};
  return safeOrder;
};
const publicReview = (review: any) => ({
  id: String(review.id || ""),
  productId: Number(review.productId),
  displayName: String(review.displayName || "Customer"),
  rating: Number(review.rating),
  text: String(review.text || ""),
  photo: String(review.photo || ""),
  createdAt: String(review.createdAt || ""),
});

if (!relationalBackendEnabled) {
  registerKvGuestOrderRoutes(app, {
    adminClient,
    get: kv.get,
    sha256,
    isPaterosDelivery,
    parseImageData,
  });
  registerKvOrderWorkflowRoutes(app, {
    adminClient,
    get: kv.get,
    set: kv.set,
    sha256,
    requireUser,
    requireOperations,
    requireAdmin,
    parseImageData,
  });
}

// Production remains on KV unless this variable is explicitly set on a
// separately deployed testing function/project.
if (relationalBackendEnabled) {
  const runtimeRef = new URL(Deno.env.get("SUPABASE_URL")!).hostname.split(".")[0];
  const expectedRef = Deno.env.get("EATS_RIA_RELATIONAL_PROJECT_REF");
  if (
    !expectedRef ||
    runtimeRef !== expectedRef ||
    runtimeRef === "thiihfetzbhpscpxemlu"
  ) {
    throw new Error(
      "Relational mode requires an explicit matching non-production project reference.",
    );
  }
  registerRelationalRoutes(app, { adminClient });
}

app.get(`${PREFIX}/health`, (c) => c.json({ status: "ok" }));

if (!relationalBackendEnabled) {
  app.post(`${PREFIX}/ai/customer-chat`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    if (auth.profile.role !== "CUSTOMER") {
      return c.json({ error: "Customer account access is required." }, 403);
    }
    if (!consumeCustomerChatRequest(auth.user.id)) {
      return c.json(
        { error: "Please wait a moment before asking another AI question." },
        429,
        { "Retry-After": "60" },
      );
    }
    const data = await body(c);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return c.json({ error: "A valid chat request is required." }, 400);
    }
    const result = await generateCustomerChatReply(data.message, data.products);
    return c.json(result.payload, result.status);
  });

  app.post(`${PREFIX}/admin/ai/analytics`, async (c) => {
    const auth = await requireAdmin(c);
    if ("response" in auth) return auth.response;

    const data = await body(c);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return c.json({ error: "A valid analytics request is required." }, 400);
    }
    const result = await generateAnalyticsInsight(data.question, data.data);
    return c.json(result.payload, result.status);
  });
}

const paymentQrColumn = (method: "gcash" | "metrobank" | "maribank") =>
  `${method}_qr_path`
const paymentQrSettingKey = (method: "gcash" | "metrobank" | "maribank") =>
  `${method}QrPath`

registerPaymentQrRoutes(app, {
  adminClient,
  requireAdmin,
  readPath: async (method) => {
    if (!relationalBackendEnabled) {
      const settings = await kv.get("business-settings")
      return String(settings?.[paymentQrSettingKey(method)] || "")
    }
    const column = paymentQrColumn(method)
    const { data, error } = await adminClient()
      .from("business_settings")
      .select(column)
      .eq("id", 1)
      .maybeSingle()
    if (error) throw error
    return String(data?.[column] || "")
  },
  savePath: async (method, path) => {
    if (!relationalBackendEnabled) {
      const settings = await kv.get("business-settings") || {}
      const oldPath = String(settings[paymentQrSettingKey(method)] || "")
      await kv.set("business-settings", {
        ...settings,
        [paymentQrSettingKey(method)]: path,
      })
      return oldPath
    }
    const column = paymentQrColumn(method)
    const { data, error: lookupError } = await adminClient()
      .from("business_settings")
      .select(column)
      .eq("id", 1)
      .maybeSingle()
    if (lookupError) throw lookupError
    const { error } = await adminClient()
      .from("business_settings")
      .upsert({ id: 1, [column]: path }, { onConflict: "id" })
    if (error) throw error
    return String(data?.[column] || "")
  },
})

app.post(`${PREFIX}/auth/signup`, async (c) => {
  const data = await body(c);
  const missing = required(data, [
    "email", "password", "fullName", "contact", "address",
  ]);
  if (missing.length) return c.json({ error: `Required fields: ${missing.join(", ")}` }, 400);
  if (!validContact(data.contact)) return c.json({ error: contactError }, 400);
  if (!data.termsAccepted) return c.json({ error: "Terms and Privacy Policy must be accepted." }, 400);
  const password = String(data.password || "");
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return c.json({ error: "Password must meet the account security requirements." }, 400);
  }

  const email = String(data.email).trim().toLowerCase();
  const { data: created, error } = await adminClient().auth.signUp({
    email,
    password: String(data.password),
    options: {
      data: { full_name: data.fullName, contact: data.contact, role: "CUSTOMER" },
    },
  });
  if (error || !created.user) {
    const duplicate = error?.message.toLowerCase().includes("already");
    return c.json({ error: duplicate ? "An account with this email already exists." : error?.message }, 400);
  }
  if (created.user.email_confirmed_at) {
    await adminClient().auth.admin.deleteUser(created.user.id);
    return c.json({
      error: "Email verification must be enabled before accounts can be created.",
    }, 400);
  }

  const now = new Date().toISOString();
  const profile: Profile = {
    userId: created.user.id,
    role: "CUSTOMER",
    email,
    fullName: String(data.fullName).trim(),
    contact: String(data.contact).trim(),
    photo: "",
    active: true,
    termsAcceptedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  const address = {
    id: crypto.randomUUID(),
    userId: created.user.id,
    label: "Home",
    fullName: profile.fullName,
    contact: profile.contact,
    house: data.address,
    street: "",
    barangay: "",
    city: "",
    province: "",
    postalCode: "",
    notes: "",
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  };
  await kv.mset(
    [`profile:${created.user.id}`, `addresses:${created.user.id}`, `cart:${created.user.id}`],
    [profile, [address], []],
  );
  return c.json({ profile }, 201);
});

app.get(`${PREFIX}/auth/me`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  return c.json({ user: { id: auth.user.id, email: auth.user.email }, profile: auth.profile });
});

app.post(`${PREFIX}/auth/audit-event`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  if (auth.profile.role !== "STAFF") {
    return c.json({ success: true });
  }
  const data = await body(c);
  const event = String(data.event || "");
  if (!["LOGIN", "LOGOUT"].includes(event)) {
    return c.json({ error: "Invalid audit event." }, 400);
  }
  const now = new Date().toISOString();
  await kv.set(
    `audit:${now}:${auth.user.id}:${crypto.randomUUID()}`,
    {
      event,
      userId: auth.user.id,
      email: String(auth.user.email || ""),
      fullName: auth.profile.fullName,
      role: "STAFF",
      targetUserId: auth.user.id,
      targetEmail: String(auth.user.email || ""),
      targetName: auth.profile.fullName,
      targetStatus: auth.profile.active ? "ACTIVE" : "DISABLED",
      timestamp: now,
    },
  );
  return c.json({ success: true });
});

app.get(`${PREFIX}/store`, async (c) => {
  const catalog = await kv.get("catalog") || [];
  const categories = await kv.get("categories") || {};
  const business = await kv.get("business-settings") || {};
  return c.json({ catalog, categories, business });
});

app.get(`${PREFIX}/account`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const [addresses, cart, orders] = await Promise.all([
    kv.get(`addresses:${auth.user.id}`),
    kv.get(`cart:${auth.user.id}`),
    kv.getByPrefix(`order:${auth.user.id}:`),
  ]);
  return c.json({
    profile: auth.profile,
    addresses: addresses || [],
    cart: cart || [],
    orders: Array.isArray(orders) ? orders.map(orderResponse) : [],
  });
});

app.put(`${PREFIX}/account/profile`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const data = await body(c);
  const missing = required(data, ["fullName", "contact"]);
  if (missing.length) return c.json({ error: `Required fields: ${missing.join(", ")}` }, 400);
  if (!validContact(data.contact)) return c.json({ error: contactError }, 400);
  const profile = {
    ...auth.profile,
    fullName: String(data.fullName).trim(),
    contact: String(data.contact).trim(),
    photo: typeof data.photo === "string" ? data.photo : (auth.profile.photo || ""),
    updatedAt: new Date().toISOString(),
  };
  await kv.set(`profile:${auth.user.id}`, profile);
  await adminClient().auth.admin.updateUserById(auth.user.id, {
    user_metadata: {
      ...(auth.user.user_metadata || {}),
      full_name: profile.fullName,
      contact: profile.contact,
      avatar_url: profile.photo,
    },
  });
  return c.json({ profile });
});

app.put(`${PREFIX}/account/addresses`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const data = await body(c);
  if (!Array.isArray(data.addresses)) return c.json({ error: "Addresses must be an array." }, 400);
  if (data.addresses.some((address: any) => !validContact(address?.contact))) {
    return c.json({ error: contactError }, 400);
  }
  await kv.set(`addresses:${auth.user.id}`, data.addresses);
  return c.json({ addresses: data.addresses });
});

app.put(`${PREFIX}/account/cart`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const data = await body(c);
  if (!Array.isArray(data.cart)) return c.json({ error: "Cart must be an array." }, 400);
  await kv.set(`cart:${auth.user.id}`, data.cart);
  return c.json({ cart: data.cart });
});

app.get(`${PREFIX}/orders`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const orders = ["ADMIN", "STAFF"].includes(auth.profile.role)
    ? await kv.getByPrefix("order:")
    : await kv.getByPrefix(`order:${auth.user.id}:`);
  return c.json({ orders: orders.map(orderResponse) });
});

app.post(`${PREFIX}/orders`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const data = await body(c);
  const missing = required(data, [
    "customerName", "contact", "preferredDate", "preferredTime",
    "paymentMethod", "fulfillment", "fulfillmentInfo",
  ]);
  if (auth.profile.role !== "ADMIN" && !String(data.email || "").trim()) {
    missing.push("email");
  }
  if (missing.length || !Array.isArray(data.items) || !data.items.length) {
    return c.json({ error: missing.length ? `Required fields: ${missing.join(", ")}` : "At least one order item is required." }, 400);
  }
  if (!validContact(data.contact)) return c.json({ error: contactError }, 400);
  const paymentMethod = String(data.paymentMethod);
  const supportedPaymentMethods = ["GCash", "Maribank", "Metrobank", "COD/COP"];
  if (!supportedPaymentMethods.includes(paymentMethod)) {
    return c.json({ error: "Select a supported payment method." }, 400);
  }
  if (paymentMethod === "COD/COP" || data.paymentStatus === "COD/COP") {
    if (
      paymentMethod !== "COD/COP" ||
      data.orderType === "RUSH" ||
      data.fulfillment !== "Delivery"
    ) {
      return c.json({ error: "COD/COP is not available for this order." }, 400);
    }
    const businessSettings = await kv.get("business-settings") || {}
    if (businessSettings.cod !== true) {
      return c.json({ error: "COD/COP is currently unavailable." }, 400);
    }
    if (
      businessSettings.paterosDelivery !== true ||
      !isPaterosDelivery(data)
    ) {
      return c.json({ error: "COD is available for delivery orders in Pateros only." }, 400);
    }
  }
  if (
    auth.profile.role === "ADMIN" &&
    data.status !== undefined &&
    !ORDER_STATUSES.includes(
      String(data.status) as (typeof ORDER_STATUSES)[number],
    )
  ) {
    return c.json({ error: "Select a valid order status." }, 400);
  }
  if (Object.hasOwn(data, "status") && String(data.status) !== String(existing.status)) {
    const nextStatus = String(data.status);
    if (!(ALLOWED_ORDER_TRANSITIONS[String(existing.status)] || []).includes(nextStatus)) {
      return c.json({
        error: `Order status cannot move from ${existing.status} to ${nextStatus}.`,
      }, 409);
    }
    if (
      nextStatus === "OUT FOR DELIVERY" &&
      existing.fulfillment !== "Delivery"
    ) {
      return c.json({ error: "Only delivery orders can be marked out for delivery." }, 409);
    }
    if (
      ["OUT FOR DELIVERY", "COMPLETED"].includes(nextStatus) &&
      existing.paymentMethod !== "COD/COP" &&
      Number(existing.remainingBalance || 0) > 0
    ) {
      return c.json({
        error: "Verify the remaining balance before sending or completing this order.",
      }, 409);
    }
    if ((Array.isArray(existing.messages) ? existing.messages : []).length >= MAX_ORDER_MESSAGES) {
      return c.json({ error: "This order message history is full." }, 409);
    }
  }
  if (
    auth.profile.role === "ADMIN" &&
    data.paymentStatus !== undefined &&
    !PAYMENT_STATUSES.includes(
      String(data.paymentStatus) as (typeof PAYMENT_STATUSES)[number],
    )
  ) {
    return c.json({ error: "Select a valid payment status." }, 400);
  }
  const paymentProof = String(data.paymentProofData || "");
  const parsedPaymentProof = paymentProof
    ? parseImageData(paymentProof, MAX_PAYMENT_PROOF_BYTES)
    : null;
  if (paymentProof && !parsedPaymentProof) {
    return c.json({ error: "Payment proof must be a JPG or PNG file up to 2 MB." }, 400);
  }
  if (
    auth.profile.role !== "ADMIN" &&
    paymentMethod !== "COD/COP" &&
    !parsedPaymentProof
  ) {
    return c.json({ error: `Payment proof is required for ${paymentMethod}.` }, 400);
  }
  const catalog = await kv.get("catalog");
  if (!Array.isArray(catalog) || !catalog.length) {
    return c.json({ error: "The store catalog has not been initialized on the server." }, 503);
  }
  const validatedItems = [];
  for (const submitted of data.items) {
    const product = catalog.find((item: any) => Number(item.id) === Number(submitted?.id));
    const quantity = Number(submitted?.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1) {
      return c.json({ error: "One or more order items are invalid or unavailable." }, 400);
    }
    if (product.available === false) {
      return c.json({ error: `${product.name || "A selected product"} is currently unavailable.` }, 409);
    }
    const referenceImagePath = String(submitted.referenceImagePath || "");
    if (
      referenceImagePath &&
      (auth.profile.role !== "CUSTOMER" ||
        !CUSTOMER_REFERENCE_PATH.test(referenceImagePath) ||
        !referenceImagePath.startsWith(`customers/${auth.user.id}/`))
    ) {
      return c.json({ error: "The reference image does not belong to this customer." }, 400);
    }
    const size = String(submitted.size || "6 inch");
    const design = String(submitted.design || "Standard design");
    const sizeFee = size.startsWith("8") ? 450 : size.startsWith("10") ? 850 : 0;
    const customizable = ["Minimalist Cake", "Number Cake", "Money Cake"]
      .some((category) => String(product.category || "").includes(category));
    const customizationFee = customizable
      ? design === "Fully customized" ? 500 : design === "Personalized colors" ? 250 : 150
      : 0;
    const unitPrice = Number(product.price) + sizeFee + customizationFee;
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return c.json({ error: "A selected product has invalid server pricing." }, 500);
    }
    validatedItems.push({
      ...submitted,
      name: product.name,
      category: product.category,
      price: unitPrice,
      quantity,
      customizationFee,
      referenceName: String(submitted.referenceName || "").replace(/[\u0000-\u001f]/g, "").slice(0, 255),
      referenceImagePath,
    });
  }
  const validatedTotal = validatedItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  let ownerId = auth.user.id;
  if (auth.profile.role === "ADMIN") {
    if (data.customerId) ownerId = String(data.customerId);
    else if (String(data.email || "").trim()) {
      const profiles = await kv.getByPrefix("profile:");
      const customer = profiles.find((profile) =>
        profile.role === "CUSTOMER" &&
        String(profile.email).toLowerCase() === String(data.email).toLowerCase()
      );
      ownerId = customer?.userId || `guest-${crypto.randomUUID()}`;
    } else {
      ownerId = `guest-${crypto.randomUUID()}`;
    }
  }
  const checkoutRequestId = String(data.checkoutRequestId || "").trim();
  if (
    auth.profile.role !== "ADMIN" &&
    checkoutRequestId &&
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(checkoutRequestId)
  ) {
    return c.json({ error: "The checkout request identifier is invalid." }, 400);
  }
  if (checkoutRequestId) {
    const previousOrders = await kv.getByPrefix(`order:${ownerId}:`);
    const previous = previousOrders.find(
      (order) => order.checkoutRequestId === checkoutRequestId,
    );
    if (previous) {
      return c.json({ order: orderResponse(previous) });
    }
  }
  const compactRequestId = checkoutRequestId.replace(/-/g, "");
  const id = compactRequestId
    ? `EATS-${compactRequestId.slice(0, 8).toUpperCase()}`
    : `EATS-${Date.now().toString().slice(-8)}`;
  let paymentProofPath = "";
  if (parsedPaymentProof) {
    paymentProofPath =
      `${ownerId}/${id}/payment-proof.${parsedPaymentProof.extension}`;
    const { error: uploadError } = await adminClient()
      .storage
      .from(PAYMENT_PROOF_BUCKET)
      .upload(paymentProofPath, parsedPaymentProof.bytes, {
        contentType: parsedPaymentProof.contentType,
        upsert: true,
      });
    if (uploadError) {
      return c.json({
        error: "Payment proof could not be saved. The order was not created.",
      }, 503);
    }
  }
  const {
    paymentProofData: _paymentProofData,
    paymentProofUrl: _paymentProofUrl,
    deliveryCity: _deliveryCity,
    ...orderData
  } = data;
  const order = {
    ...orderData,
    items: validatedItems,
    total: validatedTotal,
    id,
    userId: ownerId,
    paymentMethod,
    proofName: parsedPaymentProof
      ? String(data.proofName || "Payment proof").replace(/[\u0000-\u001f]/g, "").slice(0, 255)
      : "",
    paymentProofPath,
    checkoutRequestId,
    status: auth.profile.role === "ADMIN"
      ? data.status || "ORDER CONFIRMED"
      : paymentMethod === "COD/COP"
        ? "PENDING ADMIN CONFIRMATION"
        : "PENDING PAYMENT VERIFICATION",
    paymentStatus: auth.profile.role === "ADMIN"
      ? data.paymentStatus || (paymentMethod === "COD/COP" ? "COD/COP" : "PENDING")
      : paymentMethod === "COD/COP"
      ? "COD/COP"
      : "FOR VERIFICATION",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  try {
    await kv.set(`order:${ownerId}:${id}`, order);
  } catch {
    let proofCleanupFailed = false;
    if (paymentProofPath) {
      const { error } = await adminClient()
        .storage
        .from(PAYMENT_PROOF_BUCKET)
        .remove([paymentProofPath]);
      proofCleanupFailed = Boolean(error);
    }
    return c.json({
      error: proofCleanupFailed
        ? "The order could not be saved and payment-proof cleanup failed. Contact an administrator before retrying."
        : "The order could not be saved. Any uploaded payment proof was removed; please retry.",
    }, 503);
  }
  return c.json({ order: orderResponse(order) }, 201);
});

app.patch(`${PREFIX}/orders/:orderId/cancel`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const key = `order:${auth.user.id}:${c.req.param("orderId")}`;
  const existing = await kv.get(key);
  if (!existing) return c.json({ error: "Order not found." }, 404);
  if (!["PENDING PAYMENT VERIFICATION", "PENDING ADMIN CONFIRMATION", "ORDER CONFIRMED", "PREPARING"].includes(existing.status)) {
    return c.json({ error: "This order can no longer be cancelled." }, 409);
  }
  const order = { ...existing, status: "CANCELLED", updatedAt: new Date().toISOString() };
  await kv.set(key, order);
  return c.json({ order: orderResponse(order) });
});

app.get(`${PREFIX}/reviews/:productId`, async (c) => {
  const reviews = await kv.getByPrefix(`review:${c.req.param("productId")}:`);
  return c.json({
    reviews: reviews
      .filter((review) => review.status !== "HIDDEN")
      .map(publicReview),
  });
});

app.get(`${PREFIX}/account/reviews`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const reviews = await kv.getByPrefix("review:");
  return c.json({ reviews: reviews.filter((review) => review.userId === auth.user.id) });
});

app.post(`${PREFIX}/reviews/:productId`, async (c) => {
  const auth = await requireUser(c);
  if ("response" in auth) return auth.response;
  const productId = Number(c.req.param("productId"));
  const data = await body(c);
  const rating = Number(data.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !String(data.text || "").trim()) {
    return c.json({ error: "A 1–5 star rating and written review are required." }, 400);
  }
  if (!validReviewPhoto(data.photo)) {
    return c.json({ error: reviewPhotoError }, 400);
  }
  const orders = await kv.getByPrefix(`order:${auth.user.id}:`);
  const requestedOrderId = String(data.orderId || "").trim();
  const qualifyingOrder = orders.find((order) =>
    String(order.userId || "") === auth.user.id &&
    order.status === "COMPLETED" &&
    Array.isArray(order.items) &&
    order.items.some((item: any) => Number(item.id) === productId) &&
    (!requestedOrderId || String(order.id) === requestedOrderId)
  );
  if (!qualifyingOrder) return c.json({ error: "Only customers with a completed purchase can review this product." }, 403);
  const existing = await kv.get(`review:${productId}:${auth.user.id}`);
  if (existing) return c.json({ error: "You have already reviewed this product." }, 409);
  const review = {
    id: crypto.randomUUID(),
    productId,
    userId: auth.user.id,
    displayName: auth.profile.fullName,
    rating,
    text: String(data.text).trim(),
    photo: String(data.photo || ""),
    orderId: String(qualifyingOrder.id || ""),
    status: "PUBLISHED",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await kv.set(`review:${productId}:${auth.user.id}`, review);
  return c.json({ review: publicReview(review) }, 201);
});

app.get(`${PREFIX}/admin/reviews`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  const [reviews, profiles, catalog, orders] = await Promise.all([
    kv.getByPrefix("review:"),
    kv.getByPrefix("profile:"),
    kv.get("catalog"),
    kv.getByPrefix("order:"),
  ]);
  const enriched = reviews.map((review) => {
    const profile = profiles.find((item) => item.userId === review.userId);
    const product =
      (Array.isArray(catalog) ? catalog : []).find((item) => Number(item.id) === Number(review.productId)) ||
      orders.flatMap((order) => Array.isArray(order.items) ? order.items : [])
        .find((item) => Number(item.id) === Number(review.productId));
    return {
      ...review,
      status: review.status || "PUBLISHED",
      customerName: profile?.fullName || review.displayName || "Customer",
      customerPhoto: profile?.photo || "",
      customerEmail: profile?.email || "",
      productName: product?.name || `Product ${review.productId}`,
      productImage: product?.image || "",
    };
  });
  return c.json({ reviews: enriched });
});

app.patch(`${PREFIX}/admin/reviews/:productId/:userId`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  const key = `review:${c.req.param("productId")}:${c.req.param("userId")}`;
  const existing = await kv.get(key);
  if (!existing) return c.json({ error: "Review not found." }, 404);
  const data = await body(c);
  if (!["PUBLISHED", "HIDDEN"].includes(String(data.status))) {
    return c.json({ error: "Review status must be PUBLISHED or HIDDEN." }, 400);
  }
  const review = { ...existing, status: data.status, updatedAt: new Date().toISOString() };
  await kv.set(key, review);
  return c.json({ review });
});

app.delete(`${PREFIX}/admin/reviews/:productId/:userId`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  const key = `review:${c.req.param("productId")}:${c.req.param("userId")}`;
  const existing = await kv.get(key);
  if (!existing) return c.json({ error: "Review not found." }, 404);
  await kv.del(key);
  return c.json({ success: true });
});

app.post(`${PREFIX}/admin/orders/:userId/:orderId/confirm`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  const userId = c.req.param("userId");
  const orderId = c.req.param("orderId");
  const key = `order:${userId}:${orderId}`;
  const existing = await kv.get(key);
  if (
    !existing ||
    String(existing.userId || "") !== userId ||
    String(existing.id || "") !== orderId
  ) {
    return c.json({ error: "Order not found." }, 404);
  }
  if (
    !["PENDING PAYMENT VERIFICATION", "PENDING ADMIN CONFIRMATION"].includes(existing.status)
  ) {
    return c.json({ error: "This order is no longer awaiting verification." }, 409);
  }
  const data = await body(c);
  const unexpected = Object.keys(data).filter(
    (field) => field !== "verifiedDownpaymentAmount",
  );
  if (unexpected.length) {
    return c.json({ error: "Unexpected confirmation details." }, 400);
  }
  const paymentMethod = String(existing.paymentMethod || "");
  const total = Number(existing.total || 0);
  const now = new Date().toISOString();
  if ((Array.isArray(existing.messages) ? existing.messages : []).length >= MAX_ORDER_MESSAGES) {
    return c.json({ error: "This order message history is full." }, 409);
  }
  if (paymentMethod === "COD/COP") {
    const order = appendOrderActivity({
      ...existing,
      status: "ORDER CONFIRMED",
      paymentStatus: "COD/COP",
      requiredDownpayment: 0,
      verifiedDownpayment: 0,
      remainingBalance: total,
      balancePaymentStatus: "NOT_REQUIRED",
      approvedAt: now,
    }, createOrderActivity(
      "SYSTEM",
      "EATS Ria",
      "Your cash-on-delivery order was approved and confirmed.",
    ));
    await kv.set(key, order);
    return c.json({ order: orderResponse(order) });
  }
  if (!existing.paymentProofPath) {
    return c.json({ error: "A payment receipt must exist before downpayment approval." }, 409);
  }
  const amount = Number(data.verifiedDownpaymentAmount);
  const required = Math.ceil(total * 10) / 100;
  if (!Number.isFinite(amount) || amount < required || amount > total) {
    return c.json(
      { error: `Verified downpayment must be between ₱${required.toLocaleString()} and ₱${total.toLocaleString()}.` },
      400,
    );
  }
  const remainingBalance = Math.max(0, total - amount);
  const order = appendOrderActivity({
    ...existing,
    status: "ORDER CONFIRMED",
    paymentStatus: remainingBalance === 0 ? "PAID" : "DOWNPAYMENT VERIFIED",
    requiredDownpayment: required,
    verifiedDownpayment: amount,
    remainingBalance,
    balancePaymentStatus: remainingBalance === 0 ? "PAID" : "DUE",
    approvedAt: now,
  }, createOrderActivity(
    "SYSTEM",
    "EATS Ria",
    remainingBalance === 0
      ? `Staff verified payment of ₱${amount.toLocaleString()}. Your order is fully paid and confirmed.`
      : `Staff verified your downpayment of ₱${amount.toLocaleString()}. The remaining balance of ₱${remainingBalance.toLocaleString()} is ready to pay in order tracking.`,
  ));
  await kv.set(key, order);
  return c.json({ order: orderResponse(order) });
});

app.patch(`${PREFIX}/admin/orders/:userId/:orderId`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  const userId = c.req.param("userId");
  const orderId = c.req.param("orderId");
  const key = `order:${userId}:${orderId}`;
  const existing = await kv.get(key);
  if (
    !existing ||
    String(existing.userId || "") !== userId ||
    String(existing.id || "") !== orderId
  ) {
    return c.json({ error: "Order not found." }, 404);
  }
  const data = await body(c);
  // STEP 50C: Admin edits cannot newly assign COD/COP.
  if (data.paymentMethod === "COD/COP" || data.paymentStatus === "COD/COP") {
    return c.json({ error: "COD/COP is temporarily unavailable." }, 400);
  }
  if (
    ["DOWNPAYMENT VERIFIED", "PAID", "REFUNDED"].includes(
      String(data.paymentStatus || ""),
    )
  ) {
    return c.json({
      error: "Verified and refunded payment states must use their dedicated workflows.",
    }, 403);
  }
  const suppliedFields = Object.keys(data);
  const allowedFields = auth.profile.role === "STAFF"
    ? new Set(["status"])
    : ADMIN_ORDER_EDIT_FIELDS;
  const unsupportedFields = suppliedFields.filter((field) =>
    !allowedFields.has(field)
  );
  if (unsupportedFields.length) {
    return c.json({
      error:
        `Unsupported order fields: ${unsupportedFields.join(", ")}. Protected order data cannot be edited.`,
    }, 400);
  }
  if (!suppliedFields.length) {
    return c.json({ error: "No supported order changes were supplied." }, 400);
  }

  const updates: Record<string, unknown> = {};
  if (Object.hasOwn(data, "customerName")) {
    const customerName = String(data.customerName || "").trim();
    if (!customerName || customerName.length > 120) {
      return c.json({
        error: "Customer name is required and must be 120 characters or fewer.",
      }, 400);
    }
    updates.customerName = customerName;
  }
  if (Object.hasOwn(data, "contact")) {
    if (!validContact(data.contact)) {
      return c.json({ error: contactError }, 400);
    }
    updates.contact = String(data.contact);
  }
  if (
    Object.hasOwn(data, "status") &&
    !ORDER_STATUSES.includes(
      String(data.status) as (typeof ORDER_STATUSES)[number],
    )
  ) {
    return c.json({ error: "Select a valid order status." }, 400);
  }
  if (
    Object.hasOwn(data, "status") &&
    String(data.status) !== String(existing.status)
  ) {
    const nextStatus = String(data.status);
    if (
      !(ALLOWED_ORDER_TRANSITIONS[String(existing.status)] || []).includes(
        nextStatus,
      )
    ) {
      return c.json({
        error: `Order status cannot move from ${existing.status} to ${nextStatus}.`,
      }, 409);
    }
    if (nextStatus === "OUT FOR DELIVERY" && existing.fulfillment !== "Delivery") {
      return c.json({
        error: "Only delivery orders can move to Out for Delivery.",
      }, 409);
    }
    if (
      nextStatus === "COMPLETED" &&
      existing.fulfillment === "Delivery" &&
      existing.status !== "OUT FOR DELIVERY"
    ) {
      return c.json({
        error: "A delivery order must be marked Out for Delivery before completion.",
      }, 409);
    }
    const remainingBalance = Number(
      existing.remainingBalance ??
        (existing.paymentStatus === "PAID"
          ? 0
          : Math.max(
              0,
              Number(existing.total || 0) -
                Number(existing.verifiedDownpayment || 0),
            )),
    );
    if (
      ["OUT FOR DELIVERY", "COMPLETED"].includes(nextStatus) &&
      existing.paymentMethod !== "COD/COP" &&
      (remainingBalance > 0 || existing.paymentStatus !== "PAID")
    ) {
      return c.json({
        error: "Online payments must be fully verified before delivery or completion.",
      }, 409);
    }
    if (
      orderStatusNotification(nextStatus, String(existing.fulfillment || "")) &&
      (Array.isArray(existing.messages) ? existing.messages : []).length >= MAX_ORDER_MESSAGES
    ) {
      return c.json({
        error: "This order message history is full. Contact an administrator.",
      }, 409);
    }
  }
  if (Object.hasOwn(data, "status")) updates.status = String(data.status);
  if (
    Object.hasOwn(data, "paymentMethod") &&
    !PAYMENT_METHODS.includes(
      String(data.paymentMethod) as (typeof PAYMENT_METHODS)[number],
    )
  ) {
    return c.json({ error: "Select a valid payment method." }, 400);
  }
  if (Object.hasOwn(data, "paymentMethod")) {
    updates.paymentMethod = String(data.paymentMethod);
  }
  if (
    Object.hasOwn(data, "paymentStatus") &&
    !PAYMENT_STATUSES.includes(
      String(data.paymentStatus) as (typeof PAYMENT_STATUSES)[number],
    )
  ) {
    return c.json({ error: "Select a valid payment status." }, 400);
  }
  if (Object.hasOwn(data, "paymentStatus")) {
    updates.paymentStatus = String(data.paymentStatus);
  }
  if (
    Object.hasOwn(data, "fulfillment") &&
    !FULFILLMENT_METHODS.includes(
      String(data.fulfillment) as (typeof FULFILLMENT_METHODS)[number],
    )
  ) {
    return c.json({ error: "Select a valid fulfillment method." }, 400);
  }
  if (Object.hasOwn(data, "fulfillment")) {
    updates.fulfillment = String(data.fulfillment);
  }
  if (
    Object.hasOwn(data, "courier") &&
    !COURIERS.includes(String(data.courier) as (typeof COURIERS)[number])
  ) {
    return c.json({ error: "Select a valid courier." }, 400);
  }
  if (Object.hasOwn(data, "courier")) {
    updates.courier = String(data.courier);
  }
  if (Object.hasOwn(data, "fulfillmentInfo")) {
    const fulfillmentInfo = String(data.fulfillmentInfo || "").trim();
    if (!fulfillmentInfo || fulfillmentInfo.length > 500) {
      return c.json({
        error:
          "Delivery or pickup information is required and must be 500 characters or fewer.",
      }, 400);
    }
    updates.fulfillmentInfo = fulfillmentInfo;
  }
  if (Object.hasOwn(data, "notes")) {
    const notes = String(data.notes || "").trim();
    if (notes.length > 2000) {
      return c.json({
        error: "Admin notes must be 2,000 characters or fewer.",
      }, 400);
    }
    updates.notes = notes;
  }

  let order = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  if (Object.hasOwn(updates, "status") && updates.status !== existing.status) {
    const message = orderStatusNotification(
      String(updates.status),
      String(order.fulfillment || ""),
    );
    if (message) {
      order = appendOrderActivity(
        order,
        createOrderActivity("SYSTEM", "EATS Ria", message),
      );
    }
  }
  await kv.set(key, order);
  return c.json({ order: orderResponse(order) });
});

app.delete(`${PREFIX}/admin/orders/:userId/:orderId`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  // STEP 50C: No destructive order/payment-proof deletion in any environment.
  return c.json({ error: "Permanent order deletion is disabled." }, 403);
  const userId = c.req.param("userId");
  const orderId = c.req.param("orderId");
  const key = `order:${userId}:${orderId}`;
  const order = await kv.get(key);
  if (
    !order ||
    String(order.userId || "") !== userId ||
    String(order.id || "") !== orderId
  ) {
    return c.json({ error: "Order not found." }, 404);
  }

  let paymentProofDisposition = "not_present";
  if (order.paymentProofPath) {
    const { error } = await adminClient()
      .storage
      .from(PAYMENT_PROOF_BUCKET)
      .remove([String(order.paymentProofPath)]);
    if (error) {
      return c.json({
        error:
          "The payment proof could not be removed, so the order was retained. Retry before deleting the order.",
      }, 503);
    }
    paymentProofDisposition = "deleted";
  }

  await kv.del(key);
  return c.json({
    success: true,
    paymentProofDisposition,
    retention:
      "The order and its payment proof were permanently deleted. Customer profiles and reviews are retained.",
  });
});

app.get(`${PREFIX}/admin/orders/:userId/:orderId/payment-proof`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  const key = `order:${c.req.param("userId")}:${c.req.param("orderId")}`;
  const order = await kv.get(key);
  if (
    !order ||
    String(order.userId || "") !== String(c.req.param("userId"))
  ) {
    return c.json({ error: "Order not found." }, 404);
  }
  if (!order.paymentProofPath) {
    return c.json({ error: "No payment receipt uploaded." }, 404);
  }
  const { data, error } = await adminClient()
    .storage
    .from(PAYMENT_PROOF_BUCKET)
    .createSignedUrl(String(order.paymentProofPath), 5 * 60);
  if (error || !data?.signedUrl) {
    return c.json({
      error: "The payment receipt is missing or could not be opened.",
    }, 404);
  }
  return c.json({
    paymentProofUrl: data.signedUrl,
    expiresIn: 5 * 60,
  });
});

app.put(`${PREFIX}/admin/store`, async (c) => {
  const auth = await requireOperations(c);
  if ("response" in auth) return auth.response;
  const data = await body(c);
  const keys: string[] = [];
  const values: unknown[] = [];
  if (Array.isArray(data.catalog)) { keys.push("catalog"); values.push(data.catalog); }
  if (data.categories && typeof data.categories === "object") { keys.push("categories"); values.push(data.categories); }
  if (data.business && typeof data.business === "object") { keys.push("business-settings"); values.push(data.business); }
  if (!keys.length) return c.json({ error: "No store data supplied." }, 400);
  await kv.mset(keys, values);
  return c.json({ success: true });
});

app.get(`${PREFIX}/admin/customers`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  return c.json({ customers: await kv.getByPrefix("profile:") });
});

app.get(`${PREFIX}/admin/staff`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  const profiles = await kv.getByPrefix("profile:");
  return c.json({
    staff: profiles.filter((profile: Profile) => profile.role === "STAFF"),
  });
});

app.post(`${PREFIX}/admin/staff`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  const data = await body(c);
  const email = String(data.email || "").trim().toLowerCase();
  const password = String(data.password || "");
  const fullName = String(data.fullName || "").trim();
  const contact = String(data.contact || "").trim();
  if (!validEmail(email) || !fullName || !validContact(contact)) {
    return c.json({
      error: "Enter a valid name, email address, and 11-digit contact number.",
    }, 400);
  }
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return c.json({
      error: "Password must contain at least 8 characters, one uppercase letter, and one special character.",
    }, 400);
  }
  const existingProfiles = await kv.getByPrefix("profile:");
  if (existingProfiles.some((profile: Profile) =>
    String(profile.email || "").toLowerCase() === email
  )) {
    return c.json({ error: "An account with this email already exists." }, 409);
  }
  const created = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "STAFF" },
    user_metadata: { full_name: fullName, contact, role: "STAFF" },
  });
  if (created.error || !created.data.user) {
    const message = String(created.error?.message || "").toLowerCase();
    return c.json({
      error: message.includes("already") || message.includes("exists")
        ? "An account with this email already exists."
        : "The staff account could not be created.",
    }, 400);
  }
  const now = new Date().toISOString();
  const profile: Profile = {
    userId: created.data.user.id,
    role: "STAFF",
    email,
    fullName,
    contact,
    photo: "",
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  await kv.mset(
    [`profile:${profile.userId}`, `addresses:${profile.userId}`, `cart:${profile.userId}`],
    [profile, [], []],
  );
  await kv.set(`audit:${now}:${profile.userId}:${crypto.randomUUID()}`, {
    event: "STAFF_ACCOUNT_CREATED",
    userId: auth.profile.userId,
    actorEmail: auth.profile.email,
    email: auth.profile.email,
    fullName: auth.profile.fullName,
    role: "STAFF",
    targetUserId: profile.userId,
    targetEmail: profile.email,
    targetName: profile.fullName,
    timestamp: now,
  });
  return c.json({ staff: profile }, 201);
});

app.patch(`${PREFIX}/admin/staff/:userId`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  const profile = await getProfile(c.req.param("userId"));
  if (!profile || profile.role !== "STAFF") {
    return c.json({ error: "Staff account not found." }, 404);
  }
  const data = await body(c);
  const fullName = String(data.fullName || "").trim();
  const contact = String(data.contact || "").trim();
  const password = String(data.password || "");
  if (!fullName || !validContact(contact)) {
    return c.json({ error: "Enter a valid staff name and 11-digit contact number." }, 400);
  }
  if (password && (password.length < 8 || !/[A-Z]/.test(password) || !/[^A-Za-z0-9]/.test(password))) {
    return c.json({ error: "Password must contain at least 8 characters, one uppercase letter, and one special character." }, 400);
  }
  const now = new Date().toISOString();
  const updated = { ...profile, fullName, contact, updatedAt: now };
  await kv.set(`profile:${profile.userId}`, updated);
  const authUpdate: Record<string, unknown> = {
    user_metadata: { full_name: fullName, contact, role: "STAFF" },
  };
  if (password) authUpdate.password = password;
  const authResult = await adminClient().auth.admin.updateUserById(profile.userId, authUpdate);
  if (authResult.error) {
    await kv.set(`profile:${profile.userId}`, profile);
    return c.json({ error: "The staff account could not be updated." }, 400);
  }
  await kv.set(`audit:${now}:${auth.profile.userId}:${crypto.randomUUID()}`, {
    event: "STAFF_PROFILE_UPDATED",
    userId: auth.profile.userId,
    actorEmail: auth.profile.email,
    email: auth.profile.email,
    fullName: auth.profile.fullName,
    role: "STAFF",
    targetUserId: profile.userId,
    targetEmail: profile.email,
    targetName: fullName,
    targetStatus: profile.active ? "ACTIVE" : "DISABLED",
    timestamp: now,
  });
  return c.json({ staff: updated });
});

app.patch(`${PREFIX}/admin/staff/:userId/status`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  const profile = await getProfile(c.req.param("userId"));
  if (!profile || profile.role !== "STAFF") {
    return c.json({ error: "Staff account not found." }, 404);
  }
  const data = await body(c);
  if (typeof data.active !== "boolean") {
    return c.json({ error: "A valid staff account status is required." }, 400);
  }
  const active = data.active;
  const authUpdate = await adminClient().auth.admin.updateUserById(profile.userId, {
    ban_duration: active ? "none" : "876000h",
  });
  if (authUpdate.error) {
    return c.json({
      error: "Supabase Auth could not update the staff sign-in status.",
    }, 503);
  }
  const now = new Date().toISOString();
  const updated = { ...profile, active, updatedAt: now };
  await kv.set(`profile:${profile.userId}`, updated);
  await kv.set(`audit:${now}:${auth.profile.userId}:${crypto.randomUUID()}`, {
    event: active ? "STAFF_ACCOUNT_ENABLED" : "STAFF_ACCOUNT_DISABLED",
    userId: auth.profile.userId,
    actorEmail: auth.profile.email,
    email: auth.profile.email,
    fullName: auth.profile.fullName,
    role: "STAFF",
    targetUserId: profile.userId,
    targetEmail: profile.email,
    targetName: profile.fullName,
    targetStatus: active ? "ACTIVE" : "DISABLED",
    timestamp: now,
  });
  return c.json({ staff: updated });
});

app.delete(`${PREFIX}/admin/staff/:userId`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  const data = await body(c);
  const adminPassword = String(data.adminPassword || "");
  if (!adminPassword) {
    return c.json({ error: "Administrator password is required." }, 400);
  }
  const verification = await adminClient().auth.signInWithPassword({
    email: auth.profile.email,
    password: adminPassword,
  });
  if (verification.error || !verification.data.session) {
    return c.json({ error: "Administrator password is incorrect." }, 401);
  }
  const profile = await getProfile(c.req.param("userId"));
  if (!profile || profile.role !== "STAFF") {
    return c.json({ error: "Staff account not found." }, 404);
  }
  const deleted = await adminClient().auth.admin.deleteUser(profile.userId);
  if (deleted.error) {
    return c.json({ error: "The staff authentication account could not be deleted." }, 400);
  }
  await kv.mdel([
    `profile:${profile.userId}`,
    `addresses:${profile.userId}`,
    `cart:${profile.userId}`,
  ]);
  const now = new Date().toISOString();
  await kv.set(`audit:${now}:${auth.profile.userId}:${crypto.randomUUID()}`, {
    event: "STAFF_ACCOUNT_DELETED",
    userId: auth.profile.userId,
    actorEmail: auth.profile.email,
    email: auth.profile.email,
    fullName: auth.profile.fullName,
    role: "STAFF",
    targetUserId: profile.userId,
    targetEmail: profile.email,
    targetName: profile.fullName,
    targetStatus: "DELETED",
    timestamp: now,
  });
  return c.json({ success: true });
});

app.get(`${PREFIX}/admin/audit-log`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  const records = await kv.getByPrefix("audit:");
  const staffRecords = records.filter((record: any) =>
    record.role === "STAFF" ||
    String(record.event || "").startsWith("STAFF_")
  );
  staffRecords.sort((a: any, b: any) =>
    String(b.timestamp || "").localeCompare(String(a.timestamp || ""))
  );
  return c.json({ records: staffRecords.slice(0, 200) });
});

app.patch(`${PREFIX}/admin/customers/:userId`, async (c) => {
  const auth = await requireAdmin(c);
  if ("response" in auth) return auth.response;
  const profile = await getProfile(c.req.param("userId"));
  if (!profile) return c.json({ error: "Customer not found." }, 404);
  const data = await body(c);
  const updated = { ...profile, active: data.active ?? profile.active, updatedAt: new Date().toISOString() };
  await kv.set(`profile:${profile.userId}`, updated);
  return c.json({ profile: updated });
});

Deno.serve(app.fetch);
