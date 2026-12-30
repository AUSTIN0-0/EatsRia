import type { Hono } from "npm:hono";
import {
  consumeCustomerChatRequest,
  generateCustomerChatReply,
} from "./ai_customer_chat.ts";
import { generateAnalyticsInsight } from "./ai_analytics.ts";
import { registerProductMediaRoutes } from "./product_media_routes.ts";
import { registerOrderReferenceRoutes } from "./order_reference_routes.ts";

const PREFIX = "/make-server-ace761ff";
const PROOF_BUCKET = "payment-proofs";
const ORDER_STATUSES = [
  "PENDING PAYMENT VERIFICATION",
  "PENDING ADMIN CONFIRMATION",
  "ORDER CONFIRMED",
  "PREPARING",
  "READY FOR PICKUP / DELIVERY",
  "COMPLETED",
  "CANCELLED",
];
const PAYMENT_STATUSES = [
  "PENDING",
  "FOR VERIFICATION",
  "DOWNPAYMENT VERIFIED",
  "PAID",
  "FAILED",
  "REFUNDED",
  "COD/COP",
];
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
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const REFERENCE_IMAGE_PATH = /^(?:customers\/[0-9a-f-]{36}|guests\/[a-f0-9]{64})\/[0-9a-f-]{36}\.(?:jpg|png)$/i;
// EATS_RIA_STEP25_FLAVOR_IMAGE_MANAGER — isolated public product-choice photos.
// Each upload is authorized by requireAdmin(); the browser never writes Storage directly.
const FLAVOR_IMAGE_BUCKET = "eats-ria-flavor-images";
const FLAVOR_IMAGE_SLUGS: Record<string, string> = {
  Vanilla: "vanilla", Chocolate: "chocolate", Ube: "ube", "Red velvet": "red-velvet",
};
const flavorImageNameFromSlug = Object.fromEntries(
  Object.entries(FLAVOR_IMAGE_SLUGS).map(([name, slug]) => [slug, name]),
);
const validFlavorImageFile = /^(vanilla|chocolate|ube|red-velvet)-[0-9a-f-]{36}\.(?:png|jpg)$/i;

// STEP24 — global inventory choices, stored as per-product product_options.
const EATS_RIA_FLAVORS = ["Vanilla", "Chocolate", "Ube", "Red velvet"];
const EATS_RIA_FROSTINGS = ["Creamy Frosting", "Chocolate", "Vanilla", "Other"];
const ingredientAvailabilityFromProducts = (products: any[]) => {
  const present = (type: string, name: string) => {
    const matching = products.flatMap((product: any) => product.product_options || [])
      .filter((option: any) => option.option_type === type && option.name === name);
    return matching.length === 0 || matching.every((option: any) => option.enabled === true);
  };
  return {
    flavors: Object.fromEntries(EATS_RIA_FLAVORS.map((name) => [name, present("FLAVOR", name)])),
    frostings: Object.fromEntries(EATS_RIA_FROSTINGS.map((name) => [name, present("FROSTING", name)])),
  };
};
const validateIngredientAvailability = (data: any) => {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false;
  for (const [key, allowed] of [["flavors", EATS_RIA_FLAVORS], ["frostings", EATS_RIA_FROSTINGS]] as const) {
    const values = data[key];
    if (!values || typeof values !== "object" || Array.isArray(values) ||
        Object.keys(values).length !== allowed.length ||
        allowed.some((name) => typeof values[name] !== "boolean") ||
        !allowed.some((name) => values[name] === true)) return false;
  }
  return true;
};

type Dependencies = {
  adminClient: () => any;
};

const jsonBody = async (c: any) => {
  try {
    return await c.req.json();
  } catch {
    return {};
  }
};

const validContact = (value: unknown) => /^\d{11}$/.test(String(value ?? ""));
const validEmail = (value: unknown) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim());
const required = (data: Record<string, unknown>, fields: string[]) =>
  fields.filter((field) => !String(data[field] ?? "").trim());
const databaseError = (c: any, error: any, fallback: string, status = 500) =>
  c.json({ error: error?.message || fallback }, status);

const parseImageData = (value: unknown) => {
  const match = String(value || "").match(
    /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/]+={0,2})$/,
  );
  if (!match) return null;
  const encoded = match[2];
  const padding = encoded.endsWith("==") ? 2 : encoded.endsWith("=") ? 1 : 0;
  if (Math.floor(encoded.length * 3 / 4) - padding > MAX_IMAGE_BYTES) return null;
  try {
    const decoded = atob(encoded);
    const bytes = Uint8Array.from(decoded, (character) =>
      character.charCodeAt(0)
    );
    const valid = match[1] === "image/png"
      ? [137, 80, 78, 71, 13, 10, 26, 10].every(
        (byte, index) => bytes[index] === byte,
      )
      : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    return valid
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

const sha256 = async (value: string) => {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const bounded = (value: unknown, max: number) =>
  String(value ?? "").trim().slice(0, max);

const guestTokenIsValid = (value: unknown) =>
  /^[0-9a-f-]{72}$/i.test(String(value ?? ""));

const profileResponse = (row: any) => ({
  userId: row.user_id,
  role: row.role,
  email: row.email,
  fullName: row.full_name,
  contact: row.contact,
  photo: row.photo_url,
  active: row.active,
  termsAcceptedAt: row.terms_accepted_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const addressResponse = (row: any) => ({
  id: row.id,
  userId: row.user_id,
  label: row.label,
  fullName: row.full_name,
  contact: row.contact,
  house: row.house,
  street: row.street,
  barangay: row.barangay,
  city: row.city,
  province: row.province,
  postalCode: row.postal_code,
  notes: row.notes,
  isDefault: row.is_default,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const productResponse = (row: any) => ({
  id: Number(row.id),
  name: row.name,
  category: row.categories?.name || row.category_name || "",
  description: row.description,
  price: Number(row.base_price),
  image: row.image_url,
  media: Array.isArray(row.media) ? row.media : [],
  tag: row.tag || undefined,
  available: row.available,
  stock: row.stock ?? undefined,
  flavors: (row.product_options || [])
    .filter((option: any) => option.option_type === "FLAVOR" && option.enabled)
    .sort((a: any, b: any) => a.display_order - b.display_order)
    .map((option: any) => option.name),
});

const itemResponse = (row: any) => ({
  id: Number(row.product_id),
  name: row.product_name,
  category: row.category_name,
  image: row.product_image_url,
  price: Number(row.unit_price),
  quantity: row.quantity,
  flavor: row.flavor,
  size: row.size,
  frosting: row.frosting,
  design: row.design,
  message: row.message,
  instructions: row.instructions,
  theme: row.theme,
  colors: row.colors,
  personalizedFor: row.personalized_for,
  referenceName: row.reference_name,
  referenceImagePath: row.reference_image_path || "",
  customizationFee: Number(row.customization_fee),
});

const getReferencePathUpdates = (items: any[], ownerPrefix: string) => {
  const updates: Array<{ lineNumber: number; path: string }> = [];
  for (const [index, item] of items.entries()) {
    const path = String(item?.referenceImagePath || "");
    if (!path) continue;
    if (!REFERENCE_IMAGE_PATH.test(path) || !path.startsWith(ownerPrefix)) return null;
    updates.push({ lineNumber: index + 1, path });
  }
  return updates;
};

const persistReferencePathUpdates = async (
  db: any,
  orderId: string,
  updates: Array<{ lineNumber: number; path: string }>,
) => {
  for (const update of updates) {
    const result = await db.from("order_items")
      .update({ reference_image_path: update.path })
      .eq("order_id", orderId)
      .eq("line_number", update.lineNumber)
      .select("line_number")
      .maybeSingle();
    if (result.error) return result.error;
    if (!result.data) return new Error("The referenced order item could not be found.");
  }
  return null;
};

const orderResponse = (row: any) => {
  const payment = Array.isArray(row.payments) ? row.payments[0] : row.payments;
  const proof = payment
    ? (Array.isArray(payment.payment_proofs)
      ? payment.payment_proofs[0]
      : payment.payment_proofs)
    : null;
  return {
    id: row.id,
    userId: row.customer_user_id || row.legacy_owner_key,
    customerName: row.customer_name,
    contact: row.customer_contact,
    email: row.customer_email,
    address: row.address_snapshot,
    date: row.legacy_date,
    preferredDate: row.preferred_date || "",
    preferredTime: row.preferred_time || "",
    items: (row.order_items || [])
      .sort((a: any, b: any) => a.line_number - b.line_number)
      .map(itemResponse),
    total: Number(row.total),
    orderType: row.order_type || "REGULAR",
    rushFee: Number(row.rush_fee || 0),
    paymentMethod: payment?.method || "GCash",
    paymentStatus: payment?.status || "PENDING",
    requiredDownpayment: payment?.required_downpayment_amount === undefined
      ? (payment?.method === "COD/COP" ? 0 : Math.ceil(Number(row.total) * 10) / 100)
      : Number(payment.required_downpayment_amount),
    verifiedDownpayment: Number(payment?.verified_downpayment_amount || 0),
    remainingBalance: Math.max(0, Number(row.total) - Number(payment?.verified_downpayment_amount || 0)),
    approvedAt: row.approved_at || undefined,
    proofName: proof?.original_filename || "",
    paymentProofPath: proof?.storage_path || "",
    checkoutRequestId: row.checkout_request_id || "",
    fulfillment: row.fulfillment,
    courier: row.courier,
    fulfillmentInfo: row.fulfillment_info,
    status: row.status,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const reviewResponse = (row: any, includePrivate = false) => ({
  id: row.id,
  productId: Number(row.product_id),
  userId: includePrivate ? row.user_id || undefined : undefined,
  orderId: includePrivate ? row.order_id || undefined : undefined,
  displayName: row.anonymous_display ? "Anonymous Customer" : row.display_name,
  anonymous: Boolean(row.anonymous_display),
  rating: row.rating,
  text: row.review_text,
  photo: row.photo_data_or_url,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const orderSelect =
  "*, order_items(*), payments(*, payment_proofs(*))";

export function registerRelationalRoutes(
  app: Hono,
  { adminClient }: Dependencies,
) {
  const client = () => adminClient();

  // The bucket is intentionally public-read (customer product photos), with
  // writes routed ONLY through authenticated admin endpoints using service role.
  const listFlavorImageObjects = async () => {
    const response = await client().storage.from(FLAVOR_IMAGE_BUCKET).list("flavors", {
      limit: 100, sortBy: { column: "created_at", order: "desc" },
    });
    if (response.error) throw response.error;
    return (response.data || []).filter((entry: any) => validFlavorImageFile.test(entry.name));
  };
  const flavorImageMapFromObjects = (objects: any[]) => {
    const images: Record<string, string> = {};
    for (const item of objects) {
      const slug = String(item.name).replace(/-[0-9a-f-]{36}\.(?:png|jpg)$/i, "");
      const name = flavorImageNameFromSlug[slug];
      if (!name || images[name]) continue; // latest upload wins, sorted newest first
      const path = `flavors/${item.name}`;
      const response = client().storage.from(FLAVOR_IMAGE_BUCKET).getPublicUrl(path);
      if (response.data?.publicUrl) {
        const revision = encodeURIComponent(String(item.updated_at || item.created_at || item.id || "1"));
        images[name] = `${response.data.publicUrl}?v=${revision}`;
      }
    }
    return images;
  };
  const readFlavorImages = async () => flavorImageMapFromObjects(await listFlavorImageObjects());


  const persistIngredientAvailability = async (availability: any) => {
    const [allProducts, existingOptions] = await Promise.all([
      client().from("products").select("id"),
      client().from("product_options").select("product_id,option_type,name,price_delta,display_order"),
    ]);
    if (allProducts.error || existingOptions.error) throw allProducts.error || existingOptions.error;
    if (!(allProducts.data || []).length) throw new Error("No products available to configure.");
    const existing = new Map<string, any>((existingOptions.data || []).map((row: any) =>
      [`${row.product_id}:${row.option_type}:${row.name}`, row]));
    const rows: any[] = [];
    for (const product of allProducts.data || []) {
      for (const [type, choices] of [["FLAVOR", EATS_RIA_FLAVORS], ["FROSTING", EATS_RIA_FROSTINGS]] as const) {
        const target = type === "FLAVOR" ? availability.flavors : availability.frostings;
        for (const [index, name] of choices.entries()) {
          const previous = existing.get(`${product.id}:${type}:${name}`);
          rows.push({
            product_id: Number(product.id), option_type: type, name,
            price_delta: previous?.price_delta ?? 0,
            display_order: previous?.display_order ?? index,
            enabled: target[name],
          });
        }
      }
    }
    // One database request: rows update together, instead of partial per-product saves.
    const result = await client().from("product_options").upsert(rows, {
      onConflict: "product_id,option_type,name",
    });
    if (result.error) throw result.error;
  };

  const getAuth = async (c: any) => {
    const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return null;
    const { data, error } = await client().auth.getUser(token);
    if (error || !data.user) return null;
    let { data: profile, error: profileError } = await client()
      .from("profiles")
      .select("*")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) {
      const now = new Date().toISOString();
      const secureRole = data.user.app_metadata?.role === "ADMIN"
        ? "ADMIN"
        : data.user.app_metadata?.role === "STAFF"
          ? "STAFF"
          : "CUSTOMER";
      const insert = {
        user_id: data.user.id,
        role: secureRole,
        email: data.user.email || "",
        full_name: String(
          data.user.user_metadata?.full_name ||
            data.user.user_metadata?.name ||
            "Customer",
        ),
        contact: String(data.user.user_metadata?.contact || ""),
        photo_url: String(data.user.user_metadata?.avatar_url || ""),
        active: true,
        created_at: now,
        updated_at: now,
      };
      const result = await client().from("profiles").insert(insert).select()
        .single();
      if (result.error) throw result.error;
      profile = result.data;
      await client().from("carts").upsert(
        { user_id: data.user.id },
        { onConflict: "user_id" },
      );
    }
    if (!profile.active) return { response: c.json({ error: "Account is inactive." }, 403) };
    const profileRole = profile.role === "ADMIN" || profile.role === "STAFF"
      ? profile.role
      : "CUSTOMER";
    if (data.user.app_metadata?.role !== profileRole) {
      const appMetadata = {
        ...(data.user.app_metadata || {}),
        role: profileRole,
      };
      const roleResult = await client().auth.admin.updateUserById(data.user.id, {
        app_metadata: appMetadata,
      });
      if (roleResult.error) throw roleResult.error;
      data.user.app_metadata = appMetadata;
    }
    return { user: data.user, profile };
  };

  const requireUser = async (c: any) => {
    try {
      const auth = await getAuth(c);
      return auth ||
        { response: c.json({ error: "Authentication required." }, 401) };
    } catch (error) {
      return {
        response: databaseError(
          c,
          error,
          "The relational account could not be loaded.",
          503,
        ),
      };
    }
  };

  const requireAdmin = async (c: any) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth;
    if (auth.profile.role !== "ADMIN") {
      return {
        response: c.json({ error: "Administrator access required." }, 403),
      };
    }
    return auth;
  };

  const requireOperations = async (c: any) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth;
    if (!["ADMIN", "STAFF"].includes(auth.profile.role)) {
      return {
        response: c.json({ error: "Operations access required." }, 403),
      };
    }
    return auth;
  };

  registerProductMediaRoutes(app, {
    adminClient,
    requireOperations,
    readCatalog: async () => {
      const result = await client().from("products").select("id,media");
      if (result.error) throw result.error;
      return result.data || [];
    },
  });
  registerOrderReferenceRoutes(app, {
    adminClient,
    requireUser,
    requireOperations,
    sha256,
    resolveReferencePath: async (userId, orderId, lineNumber) => {
      const order = await client().from("orders").select("id")
        .eq("id", orderId).eq("legacy_owner_key", userId).maybeSingle();
      if (order.error) throw order.error;
      if (!order.data) return null;
      const item = await client().from("order_items").select("reference_image_path")
        .eq("order_id", orderId).eq("line_number", lineNumber).maybeSingle();
      if (item.error) throw item.error;
      return item.data?.reference_image_path || null;
    },
    isReferenceImageAttached: async (path) => {
      const item = await client().from("order_items").select("id")
        .eq("reference_image_path", path).limit(1).maybeSingle();
      if (item.error) throw item.error;
      return Boolean(item.data);
    },
  });

  const loadOrders = async (userId?: string) => {
    let query = client().from("orders")
      .select(orderSelect)
      .order("created_at", { ascending: false });
    if (userId) query = query.eq("customer_user_id", userId);
    const result = await query;
    if (result.error) throw result.error;
    return (result.data || []).map(orderResponse);
  };

  const loadCart = async (userId: string) => {
    const cartResult = await client().from("carts").select("id")
      .eq("user_id", userId).maybeSingle();
    if (cartResult.error) throw cartResult.error;
    if (!cartResult.data) return [];
    const items = await client().from("cart_items")
      .select("*, products(*, categories(name), product_options(*))")
      .eq("cart_id", cartResult.data.id)
      .order("created_at");
    if (items.error) throw items.error;
    return (items.data || []).map((row: any) => ({
      ...productResponse(row.products),
      quantity: row.quantity,
      price: Number(row.quoted_unit_price),
      flavor: row.flavor,
      size: row.size,
      frosting: row.frosting,
      design: row.design,
      message: row.message,
      instructions: row.instructions,
      theme: row.theme,
      colors: row.colors,
      personalizedFor: row.personalized_for,
      referenceName: row.reference_name,
      referenceImagePath: row.reference_image_path || "",
      customizationFee: Number(row.customization_fee),
    }));
  };

  app.post(`${PREFIX}/auth/signup`, async (c) => {
    const data = await jsonBody(c);
    const missing = required(data, [
      "email",
      "password",
      "fullName",
      "contact",
      "address",
    ]);
    if (missing.length) {
      return c.json({ error: `Required fields: ${missing.join(", ")}` }, 400);
    }
    if (!validEmail(String(data.email || ""))) {
      return c.json({ error: "Please enter a valid email address." }, 400);
    }
    if (!validContact(data.contact)) {
      return c.json({ error: "Contact number must contain exactly 11 digits." }, 400);
    }
    const password = String(data.password || "");
    if (
      !data.termsAccepted ||
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      return c.json({ error: "Password must meet the account security requirements." }, 400);
    }
    if (
      !/^[A-Za-zÀ-ÿ'’-]+(?:[ -][A-Za-zÀ-ÿ'’-]+)*$/.test(String(data.firstName || "").trim()) ||
      !/^[A-Za-zÀ-ÿ'’-]+(?:[ -][A-Za-zÀ-ÿ'’-]+)*$/.test(String(data.lastName || "").trim()) ||
      !data.houseNumber ||
      !data.street ||
      !data.barangay ||
      !data.city
    ) {
      return c.json({ error: "Complete all required personal and address fields." }, 400);
    }
    const email = String(data.email).trim().toLowerCase();
    const created = await client().auth.signUp({
      email,
      password: String(data.password),
      options: {
        data: {
          first_name: data.firstName,
          middle_initial: data.middleInitial,
          last_name: data.lastName,
          full_name: data.fullName,
          contact: data.contact,
          role: "CUSTOMER",
        },
      },
    });
    if (created.error || !created.data.user) {
      const message = String(created.error?.message || "").toLowerCase();
      if (message.includes("already") || message.includes("registered") || message.includes("exists")) {
        return c.json({ error: "An account with this email address is already registered." }, 409);
      }
      if (message.includes("invalid email")) {
        return c.json({ error: "Please enter a valid email address." }, 400);
      }
      return c.json({ error: "Account could not be created. Please check your details and try again." }, 400);
    }
    if (created.data.user.email_confirmed_at) {
      await client().auth.admin.deleteUser(created.data.user.id);
      return c.json({
        error: "Email verification must be enabled before accounts can be created.",
      }, 400);
    }
    const userId = created.data.user.id;
    const now = new Date().toISOString();
    const profileInsert = {
      user_id: userId,
      role: "CUSTOMER",
      email,
      full_name: String(data.fullName).trim(),
      contact: String(data.contact),
      photo_url: "",
      active: true,
      terms_accepted_at: now,
      created_at: now,
      updated_at: now,
    };
    const profile = await client().from("profiles").insert(profileInsert)
      .select().single();
    if (profile.error) {
      await client().auth.admin.deleteUser(userId);
      return databaseError(c, profile.error, "Profile could not be created.", 503);
    }
    const related = await Promise.all([
      client().from("addresses").insert({
        user_id: userId,
        legacy_id: crypto.randomUUID(),
        label: "Home",
        full_name: profileInsert.full_name,
        contact: profileInsert.contact,
        house: [String(data.houseNumber || ""), String(data.buildingName || "")].filter(Boolean).join(", "),
        street: String(data.street || ""),
        barangay: String(data.barangay || ""),
        city: String(data.city || ""),
        province: "Metro Manila",
        notes: String(data.address || ""),
        is_default: true,
      }),
      client().from("carts").insert({ user_id: userId }),
    ]);
    if (related.some((result) => result.error)) {
      await client().from("profiles").delete().eq("user_id", userId);
      await client().auth.admin.deleteUser(userId);
      return c.json({ error: "Account setup could not be completed." }, 503);
    }
    return c.json({ profile: profileResponse(profile.data) }, 201);
  });

  app.post(`${PREFIX}/admin/ai/analytics`, async (c) => {
    const auth = await requireAdmin(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return c.json({ error: "A valid analytics request is required." }, 400);
    }
    const result = await generateAnalyticsInsight(data.question, data.data);
    return c.json(result.payload, result.status);
  });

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
    const data = await jsonBody(c);
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return c.json({ error: "A valid chat request is required." }, 400);
    }
    const result = await generateCustomerChatReply(data.message, data.products);
    return c.json(result.payload, result.status);
  });

  app.get(`${PREFIX}/auth/me`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    return c.json({
      user: { id: auth.user.id, email: auth.user.email },
      profile: profileResponse(auth.profile),
    });
  });

  app.get(`${PREFIX}/store`, async (c) => {
    const [categories, products, settings, couriers] = await Promise.all([
      client().from("categories").select("*").order("display_order"),
      client().from("products")
        .select("*, categories(name), product_options(*)")
        .order("id"),
      client().from("business_settings").select("*").eq("id", 1).maybeSingle(),
      client().from("business_couriers").select("*").eq("settings_id", 1)
        .order("display_order"),
    ]);
    const error = categories.error || products.error || settings.error ||
      couriers.error;
    if (error) return databaseError(c, error, "Store could not be loaded.", 503);
    const s = settings.data || {};
    // Existing store functionality must survive before bucket setup or if Storage is down.
    let flavorImages: Record<string, string> = {};
    try { flavorImages = await readFlavorImages(); }
    catch (error) { console.warn("STEP25: flavor image lookup unavailable.", error); }
    return c.json({
      catalog: (products.data || []).map(productResponse),
      ingredientAvailability: ingredientAvailabilityFromProducts(products.data || []),
      flavorImages,
      categories: Object.fromEntries(
        (categories.data || []).map((row: any) => [row.name, row.enabled]),
      ),
      business: settings.data
        ? {
          businessName: s.business_name,
          contact: s.contact,
          email: s.email,
          address: s.address,
          description: s.description,
          gcash: s.gcash,
          metrobank: s.metrobank,
          maribank: s.maribank,
          cod: s.cod_enabled,
          // STEP64A3: TESTING only, account pickup only, runtime fail-closed.
          codCheckoutEnabled:
            Deno.env.get("EATS_RIA_ENABLE_COD_COP_TESTING") === "true" &&
            new URL(Deno.env.get("SUPABASE_URL") || "https://unset.invalid")
              .hostname.split(".")[0] === "huwngpgwxjubcyzgeyou" &&
            s.cod_enabled === true,
          paterosDelivery: s.pateros_delivery_enabled,
          couriers: (couriers.data || []).filter((row: any) => row.enabled)
            .map((row: any) => row.courier_name).join(", "),
          deliveryNotes: s.delivery_notes,
          cancellation: s.cancellation_policy,
          processing: s.processing_policy,
          adminName: s.admin_name,
          adminEmail: s.admin_email,
          orderNotifications: s.order_notifications,
          paymentNotifications: s.payment_notifications,
          customerUpdates: s.customer_updates,
          adminPhoto: s.admin_photo_url,
          websiteLogo: s.website_logo_url,
          businessCoverPhoto: s.business_cover_photo_url,
        }
        : {},
    });
  });

  app.get(`${PREFIX}/account`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    try {
      const [addresses, cart, orders] = await Promise.all([
        client().from("addresses").select("*").eq("user_id", auth.user.id)
          .order("created_at"),
        loadCart(auth.user.id),
        loadOrders(auth.user.id),
      ]);
      if (addresses.error) throw addresses.error;
      return c.json({
        profile: profileResponse(auth.profile),
        addresses: (addresses.data || []).map(addressResponse),
        cart,
        orders,
      });
    } catch (error) {
      return databaseError(c, error, "Account data could not be loaded.", 503);
    }
  });

  app.put(`${PREFIX}/account/profile`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (!String(data.fullName || "").trim() || !validContact(data.contact)) {
      return c.json({ error: "Valid name and contact are required." }, 400);
    }
    const result = await client().from("profiles").update({
      full_name: String(data.fullName).trim(),
      contact: String(data.contact),
      photo_url: typeof data.photo === "string" ? data.photo : String(auth.profile.photo_url || ""),
    }).eq("user_id", auth.user.id).select().single();
    if (!result.error) {
      await adminClient().auth.admin.updateUserById(auth.user.id, {
        user_metadata: {
          ...(auth.user.user_metadata || {}),
          full_name: String(data.fullName).trim(),
          contact: String(data.contact),
          avatar_url: typeof data.photo === "string" ? data.photo : "",
        },
      });
    }
    return result.error
      ? databaseError(c, result.error, "Profile could not be saved.")
      : c.json({ profile: profileResponse(result.data) });
  });

  app.put(`${PREFIX}/account/addresses`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (
      !Array.isArray(data.addresses) ||
      data.addresses.some((address: any) => !validContact(address.contact))
    ) return c.json({ error: "Valid addresses are required." }, 400);
    const rows = data.addresses.map((address: any, index: number) => ({
      id: /^[0-9a-f-]{36}$/i.test(String(address.id || ""))
        ? address.id
        : crypto.randomUUID(),
      user_id: auth.user.id,
      legacy_id: String(address.id || index),
      label: address.label || "Home",
      full_name: address.fullName,
      contact: address.contact,
      house: address.house || "",
      street: address.street || "",
      barangay: address.barangay || "",
      city: address.city || "",
      province: address.province || "",
      postal_code: address.postalCode || "",
      notes: address.notes || "",
      is_default: Boolean(address.isDefault),
    }));
    // STEP 38: Atomic address replacement.
    // Customer identity comes only from requireUser().
    const result = await client().rpc("eats_ria_replace_customer_addresses_v1", {
      p_user_id: auth.user.id,
      p_addresses: rows,
    });

    if (result.error) {
      return databaseError(c, result.error, "Addresses could not be saved.");
    }

    return c.json({
      addresses: (result.data || []).map(addressResponse),
    });
  });
  app.put(`${PREFIX}/account/cart`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (!Array.isArray(data.cart)) return c.json({ error: "Cart must be an array." }, 400);
    const cart = await client().from("carts").upsert(
      { user_id: auth.user.id },
      { onConflict: "user_id" },
    ).select().single();
    if (cart.error) return databaseError(c, cart.error, "Cart could not be opened.");
    const productIds = data.cart.map((item: any) => Number(item.id));
    const products = productIds.length
      ? await client().from("products").select("id, base_price").in("id", productIds)
      : { data: [], error: null };
    if (products.error) return databaseError(c, products.error, "Products could not be checked.");
    const prices = new Map((products.data || []).map((row: any) => [Number(row.id), Number(row.base_price)]));
    const invalidReference = data.cart.some((item: any) => {
      const path = String(item.referenceImagePath || "");
      return path && (
        !REFERENCE_IMAGE_PATH.test(path) ||
        !path.startsWith(`customers/${auth.user.id}/`)
      );
    });
    if (invalidReference) {
      return c.json({ error: "A cart reference image does not belong to this customer." }, 400);
    }
    const rows = data.cart.map((item: any) => ({
      cart_id: cart.data.id,
      product_id: Number(item.id),
      legacy_signature: [
        item.id,
        item.flavor,
        item.size,
        item.frosting,
        item.design,
        item.message,
      ].join("|"),
      quantity: Math.max(1, Number(item.quantity) || 1),
      quoted_unit_price: Number(item.price ?? prices.get(Number(item.id)) ?? 0),
      flavor: item.flavor || "",
      size: item.size || "",
      frosting: item.frosting || "",
      design: item.design || "",
      message: item.message || "",
      instructions: item.instructions || "",
      theme: item.theme || "",
      colors: item.colors || "",
      personalized_for: item.personalizedFor || "",
      reference_name: item.referenceName || "",
      reference_image_path: item.referenceImagePath || "",
      customization_fee: Number(item.customizationFee || 0),
    }));
    const cleared = await client().from("cart_items").delete().eq("cart_id", cart.data.id);
    if (cleared.error) return databaseError(c, cleared.error, "Cart could not be replaced.");
    if (rows.length) {
      const inserted = await client().from("cart_items").insert(rows);
      if (inserted.error) return databaseError(c, inserted.error, "Cart items could not be saved.");
    }
    return c.json({ cart: await loadCart(auth.user.id) });
  });

  app.get(`${PREFIX}/orders`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    try {
      return c.json({
        orders: await loadOrders(
          ["ADMIN", "STAFF"].includes(auth.profile.role) ? undefined : auth.user.id,
        ),
      });
    } catch (error) {
      return databaseError(c, error, "Orders could not be loaded.", 503);
    }
  });

  app.post(`${PREFIX}/guest/orders`, async (c) => {
    if (Deno.env.get("EATS_RIA_ENABLE_GUEST_ORDERS") !== "true") {
      return c.json({ error: "Guest checkout is temporarily unavailable." }, 503);
    }
    const data = await jsonBody(c);
    // STEP 50C: COD/COP remains unavailable until address eligibility is verified.
    if (data.paymentMethod === "COD/COP") {
      return c.json({ error: "COD/COP is temporarily unavailable." }, 400);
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
      !data.items.length ||
      data.items.length > 20 ||
      !validContact(data.contact) ||
      !validEmail(data.email) ||
      !PAYMENT_METHODS.includes(String(data.paymentMethod)) ||
      !FULFILLMENTS.includes(String(data.fulfillment)) ||
      !COURIERS.includes(String(data.courier)) ||
      !/^[0-9a-f-]{36}$/i.test(String(data.checkoutRequestId)) ||
      !guestTokenIsValid(data.guestAccessToken)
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
    const preferredDate = new Date(`${data.preferredDate}T00:00:00+08:00`);
    const todayInManila = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
    }).format(new Date());
    if (
      Number.isNaN(preferredDate.getTime()) ||
      String(data.preferredDate) < todayInManila ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(data.preferredTime)) ||
      (String(data.preferredDate) === todayInManila &&
        String(data.preferredTime) <= new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
        }).format(new Date())) ||
      (data.fulfillment === "Delivery" && !bounded(data.address, 500))
    ) {
      return c.json({ error: "A valid future schedule and delivery address are required." }, 400);
    }

    // STEP64C4: Guest checkout is REGULAR only until Guest Rush QA passes.
    // Do not trust browser-submitted order type or schedule.
    if ((data.orderType ?? "REGULAR") !== "REGULAR") {
      return c.json({ error: "Guest Rush checkout is not yet available." }, 400);
    }
    const earliestGuestDate = new Date(
      Date.now() + 8 * 60 * 60 * 1000 + 7 * 86400000
    ).toISOString().slice(0, 10);
    if (String(data.preferredDate) < earliestGuestDate) {
      return c.json(
        { error: "Regular guest orders require at least 7 days advance booking." },
        400
      );
    }
    const email = bounded(data.email, 254).toLowerCase();
    const guestTokenHash = await sha256(String(data.guestAccessToken));
    const guestReferenceUpdates = getReferencePathUpdates(
      data.items,
      `guests/${guestTokenHash}/`,
    );
    if (!guestReferenceUpdates) {
      return c.json({ error: "A reference image does not belong to this checkout." }, 400);
    }
    const checkoutId = String(data.checkoutRequestId);
    const existing = await client().from("orders").select(orderSelect)
      .eq("checkout_request_id", checkoutId)
      .eq("guest_access_token_hash", guestTokenHash)
      .eq("is_guest", true)
      .gt("guest_access_expires_at", new Date().toISOString()).maybeSingle();
    if (existing.error) {
      return databaseError(c, existing.error, "Guest checkout could not be checked.");
    }
    if (existing.data) {
      const attachmentError = await persistReferencePathUpdates(
        client(), existing.data.id, guestReferenceUpdates,
      );
      if (attachmentError) {
        return databaseError(c, attachmentError, "Order reference images could not be linked. Retry this checkout.", 503);
      }
      const refreshed = await client().from("orders").select(orderSelect)
        .eq("id", existing.data.id).single();
      if (refreshed.error) {
        return databaseError(c, refreshed.error, "Guest order could not be reloaded.", 503);
      }
      return c.json({
        order: orderResponse(refreshed.data),
        guestAccessToken: data.guestAccessToken,
      });
    }

    // STEP64C24P: Reject reused IDs without revealing order details.
    const reusedCheckout = await client().from("orders").select("id")
      .eq("checkout_request_id", checkoutId).maybeSingle();
    if (reusedCheckout.error) {
      return databaseError(c, reusedCheckout.error, "Checkout request could not be checked.", 503);
    }
    if (reusedCheckout.data) {
      return c.json({ error: "Checkout request already exists or tracking access has expired." }, 409);
    }
    const forwarded = c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      c.req.header("cf-connecting-ip") ||
      "unknown";
    const rateBucket = await sha256(`guest-order:${forwarded}:${email}`);
    const rateLimit = await client().rpc("eats_ria_take_guest_checkout_slot", {
      p_bucket_hash: rateBucket,
      p_max_attempts: 5,
      p_window_seconds: 900,
    });
    if (rateLimit.error) {
      return databaseError(c, rateLimit.error, "Guest checkout rate limiting is unavailable.", 503);
    }
    if (!rateLimit.data) {
      return c.json({ error: "Too many guest checkout attempts. Please try again later." }, 429);
    }

    const productIds = [...new Set(data.items.map((item: any) => Number(item.id)))];
    const products = await client().from("products")
      .select("*, categories(name), product_options(*)")
      .in("id", productIds);
    if (products.error) {
      return databaseError(c, products.error, "Products could not be validated.");
    }
    const byId = new Map<number, any>((products.data || []).map((row: any) => [Number(row.id), row]));
    const itemRows = [];
    const guestReferencePrefix = `guests/${await sha256(data.guestAccessToken)}/`;
    for (const [index, submitted] of data.items.entries()) {
      const product = byId.get(Number(submitted.id));
      const quantity = Number(submitted.quantity);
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
      if (
        referenceImagePath &&
        (!REFERENCE_IMAGE_PATH.test(referenceImagePath) ||
          !referenceImagePath.startsWith(guestReferencePrefix))
      ) {
        return c.json({ error: "The reference image does not belong to this checkout." }, 400);
      }
      const size = bounded(submitted.size || "6 inch", 80);
      const flavor = bounded(submitted.flavor || "Vanilla", 80);
      const frosting = bounded(submitted.frosting || "Creamy Frosting", 80);
      const design = bounded(submitted.design || "Standard design", 80);
      const defaults: Record<string, string[]> = {
        SIZE: ["6 inch", "8 inch (+₱450)", "10 inch (+₱850)"],
        FLAVOR: ["Vanilla", "Chocolate", "Ube", "Red velvet"],
        FROSTING: ["Creamy Frosting", "Chocolate", "Whipped Cream", "Cream Cheese"],
        DESIGN: ["Standard design", "Personalized colors", "Fully customized"],
      };
      const selected = { SIZE: size, FLAVOR: flavor, FROSTING: frosting, DESIGN: design };
      let optionTotal = 0;
      for (const [type, name] of Object.entries(selected)) {
        const declared = (product.product_options || []).filter(
          (option: any) => option.option_type === type,
        );
        const configured = declared.filter((option: any) => option.enabled);
        if (declared.length && configured.length === 0) {
          return c.json({ error: `Unavailable ${type.toLowerCase()} option.` }, 409);
        }
        if (configured.length) {
          const match = configured.find((option: any) => option.name === name);
          if (!match) return c.json({ error: `Invalid ${type.toLowerCase()} option.` }, 409);
          optionTotal += Number(match.price_delta);
        } else if (!defaults[type].includes(name)) {
          return c.json({ error: `Invalid ${type.toLowerCase()} option.` }, 409);
        }
      }
      if (!(product.product_options || []).some((option: any) =>
        option.option_type === "SIZE" && option.enabled
      )) {
        optionTotal += size.startsWith("8") ? 450 : size.startsWith("10") ? 850 : 0;
      }
      const customizable = ["Minimalist Cake", "Number Cake", "Money Cake"]
        .some((name) => String(product.categories?.name || "").includes(name));
      let customizationFee = 0;
      if (
        customizable &&
        !(product.product_options || []).some((option: any) =>
          option.option_type === "DESIGN" && option.enabled
        )
      ) {
        customizationFee = design === "Fully customized"
          ? 500
          : design === "Personalized colors"
          ? 250
          : 150;
        optionTotal += customizationFee;
      }
      itemRows.push({
        line_number: index + 1,
        product_id: product.id,
        product_name: product.name,
        category_name: product.categories?.name || "",
        product_image_url: product.image_url,
        unit_price: Number(product.base_price) + optionTotal,
        quantity,
        flavor,
        size,
        frosting,
        design,
        message: bounded(submitted.message, 300),
        instructions: bounded(submitted.instructions, 1000),
        theme: bounded(submitted.theme, 200),
        colors: bounded(submitted.colors, 200),
        personalized_for: bounded(submitted.personalizedFor, 200),
        reference_name: bounded(submitted.referenceName, 255),
        reference_image_path: referenceImagePath,
        customization_fee: customizationFee,
      });
    }
    const total = itemRows.reduce(
      (sum, item) => sum + item.unit_price * item.quantity,
      0,
    );
    if (!Number.isFinite(total) || total <= 0 || total > 1_000_000) {
      return c.json({ error: "The server-calculated order total is invalid." }, 400);
    }

    const parsedProof = data.paymentProofData
      ? parseImageData(data.paymentProofData)
      : null;
    if (data.paymentMethod !== "COD/COP" && !parsedProof) {
      return c.json({ error: "A valid payment proof is required." }, 400);
    }
    // STEP64C25Q: Claim checkout atomically BEFORE the payment-proof Storage upload.
    // The claim persists on ambiguous failure; never silently take over an expired claim.
    const claimResult = await client().rpc("eats_ria_claim_guest_checkout", {
      p_checkout_request_id: checkoutId,
      p_guest_token_hash: guestTokenHash,
    });
    if (claimResult.error) {
      return databaseError(c, claimResult.error, "Checkout reservation is unavailable.", 503);
    }
    const claimRow = Array.isArray(claimResult.data) ? claimResult.data[0] : null;
    if (!claimRow || typeof claimRow.outcome !== "string") {
      return c.json({ error: "Checkout reservation could not be verified." }, 503);
    }
    if (claimRow.outcome === "COMPLETED") {
      const completedOrder = await client().from("orders").select(orderSelect)
        .eq("checkout_request_id", checkoutId)
        .eq("guest_access_token_hash", guestTokenHash)
        .eq("is_guest", true)
        .gt("guest_access_expires_at", new Date().toISOString()).maybeSingle();
      if (completedOrder.error || !completedOrder.data) {
        return c.json({ error: "Completed checkout could not be verified. Contact support." }, 503);
      }
      return c.json({
        order: orderResponse(completedOrder.data),
        guestAccessToken: data.guestAccessToken,
        trackingExpiresAt: completedOrder.data.guest_access_expires_at,
      }, 200);
    }
    if (claimRow.outcome !== "ACQUIRED" || !claimRow.claim_id) {
      return c.json({ error: "Checkout is already processing or requires reconciliation. Retry with the same checkout details; do not start a new checkout." }, 409);
    }
    const acquiredClaimId = String(claimRow.claim_id);

    const ownerKey = `guest-${crypto.randomUUID()}`;
    const proofPath = parsedProof
      ? `${ownerKey}/${checkoutId}/payment-proof.${parsedProof.extension}`
      : null;
    if (parsedProof && proofPath) {
      const uploaded = await client().storage.from(PROOF_BUCKET).upload(
        proofPath,
        parsedProof.bytes,
        { contentType: parsedProof.contentType, upsert: false },
      );
      if (uploaded.error) {
        // STEP64C25W: Order creation has NOT been attempted at this point.
        // Mark this owned claim failed only after the RPC confirms the transition.
        // Never release/reclaim a claim after an ambiguous order-create outcome.
        const failedClaim = await client().rpc("eats_ria_fail_guest_checkout_claim", {
          p_checkout_request_id: checkoutId,
          p_guest_token_hash: guestTokenHash,
          p_claim_id: acquiredClaimId,
        });
        if (failedClaim.error || failedClaim.data !== true) {
          console.error("Guest checkout proof failure could not finalize claim safely.",
            failedClaim.error?.code || "unverified");
          return c.json({
            error: "Payment upload failed and checkout status needs reconciliation. Do not create a new checkout; contact support with the same checkout details.",
          }, 503);
        }
        // A FAILED claim remains reserved; retries require manual reconciliation.
        return databaseError(c, uploaded.error, "Payment proof could not be saved. This checkout requires reconciliation before retrying.", 503);
      }
    }

    const created = await client().rpc("eats_ria_create_guest_order", {
      p_checkout_request_id: checkoutId,
      p_guest_access_token_hash: guestTokenHash,
      p_guest_access_expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      p_legacy_owner_key: ownerKey,
      p_customer_name: bounded(data.customerName, 120),
      p_customer_email: email,
      p_customer_contact: String(data.contact),
      p_address_snapshot: bounded(data.address, 500),
      p_preferred_date: data.preferredDate,
      p_preferred_time: data.preferredTime,
      p_total: total,
      p_fulfillment: data.fulfillment,
      p_courier: data.courier,
      p_fulfillment_info: bounded(data.fulfillmentInfo, 500),
      p_notes: bounded(data.notes, 2000),
      p_items: itemRows,
      p_payment_method: data.paymentMethod,
      p_payment_status: data.paymentMethod === "COD/COP" ? "COD/COP" : "FOR VERIFICATION",
      p_proof_path: proofPath,
      p_proof_name: bounded(data.proofName || "Payment proof", 255),
      p_proof_mime_type: parsedProof?.contentType || null,
      p_proof_byte_size: parsedProof?.bytes.length || null,
    });
    if (created.error) {
      // Reconcile a possible concurrent commit before removing Storage data.
      const retryGuestHash = await sha256(String(data.guestAccessToken));
      const retry = await client().from("orders").select(orderSelect)
        .eq("checkout_request_id", checkoutId)
        .eq("guest_access_token_hash", retryGuestHash)
        .eq("is_guest", true)
        .gt("guest_access_expires_at", new Date().toISOString()).maybeSingle();

      if (!retry.error && retry.data) {
        const reconciledCompletion = await client().rpc("eats_ria_complete_guest_checkout_claim", {
          p_checkout_request_id: checkoutId,
          p_guest_token_hash: guestTokenHash,
          p_claim_id: acquiredClaimId,
          p_order_id: retry.data.id,
        });
        if (reconciledCompletion.error || reconciledCompletion.data !== true) {
          console.error("Guest checkout claim completion requires manual reconciliation.");
          return c.json({ error: "Order exists but checkout confirmation needs reconciliation. Contact support with the same checkout request ID." }, 503);
        }
        const attachmentError = await persistReferencePathUpdates(
          client(), retry.data.id, guestReferenceUpdates,
        );
        if (attachmentError) {
          return databaseError(c, attachmentError, "Order reference images could not be linked. Retry this checkout.", 503);
        }
        // Keep the existing proof intact. Never delete a potentially
        // referenced object during a concurrent retry.
        const refreshed = await client().from("orders").select(orderSelect)
          .eq("id", retry.data.id).single();
        if (refreshed.error) {
          return databaseError(c, refreshed.error, "Guest order could not be reloaded.", 503);
        }
        return c.json({
          order: orderResponse(refreshed.data),
          guestAccessToken: data.guestAccessToken,
          trackingExpiresAt: retry.data.guest_access_expires_at,
        }, 200);
      }

      console.error(
        "Guest order RPC status requires reconciliation.",
        created.error.code || "unknown"
      );

      return c.json({
        error: "Checkout status could not be verified. Do not start a new checkout. Retry using the same checkout request ID and guest token.",
      }, 503);
    }
    // Finalize the owned claim after order creation. Do not create another order if this fails.
    const completeClaim = await client().rpc("eats_ria_complete_guest_checkout_claim", {
      p_checkout_request_id: checkoutId,
      p_guest_token_hash: guestTokenHash,
      p_claim_id: acquiredClaimId,
      p_order_id: created.data,
    });
    if (completeClaim.error || completeClaim.data !== true) {
      console.error("Guest checkout claim completion needs reconciliation.");
      return c.json({ error: "Order saved but checkout confirmation needs reconciliation. Contact support with the same checkout request ID." }, 503);
    }
    const attachmentError = await persistReferencePathUpdates(
      client(), created.data, guestReferenceUpdates,
    );
    if (attachmentError) {
      return databaseError(c, attachmentError, "Order was saved but its reference image could not be linked. Retry this checkout.", 503);
    }
    const saved = await client().from("orders").select(orderSelect)
      .eq("id", created.data).single();
    return saved.error
      ? databaseError(c, saved.error, "Guest order could not be reloaded.")
      : c.json({
        order: orderResponse(saved.data),
        guestAccessToken: data.guestAccessToken,
        trackingExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      }, 201);
  });

  app.get(`${PREFIX}/guest/orders/:orderId`, async (c) => {
    const token = c.req.header("X-Guest-Order-Token") || "";
    if (!guestTokenIsValid(token)) {
      return c.json({ error: "A valid guest tracking token is required." }, 401);
    }
    const tokenHash = await sha256(token);
    const result = await client().from("orders").select(orderSelect)
      .eq("id", c.req.param("orderId"))
      .eq("guest_access_token_hash", tokenHash)
      .eq("is_guest", true)
      .gt("guest_access_expires_at", new Date().toISOString())
      .maybeSingle();
    return result.error || !result.data
      ? c.json({ error: "Guest order not found or tracking access has expired." }, 404)
      : c.json({ order: orderResponse(result.data) });
  });

  app.post(`${PREFIX}/orders`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    // STEP64A3: Authenticated Cash on Pickup pilot, Testing project ONLY.
    // Delivery eligibility has not been verified: COD Delivery stays blocked.
    if (data.paymentMethod === "COD/COP") {
      const runtimeRef = new URL(Deno.env.get("SUPABASE_URL") || "https://unset.invalid")
        .hostname.split(".")[0];
      if (runtimeRef !== "huwngpgwxjubcyzgeyou" ||
          Deno.env.get("EATS_RIA_ENABLE_COD_COP_TESTING") !== "true") {
        return c.json({ error: "COD/COP is temporarily unavailable." }, 400);
      }
      if (data.fulfillment !== "Personal Pickup") {
        return c.json({ error: "Cash on Delivery is not yet available. Select Personal Pickup for Cash on Pickup." }, 400);
      }
      if (data.paymentProofData || data.proofName) {
        return c.json({ error: "Cash on Pickup must not include an online payment proof." }, 400);
      }
    }
    const missing = required(data, [
      "customerName", "contact", "preferredDate", "preferredTime",
      "paymentMethod", "fulfillment", "fulfillmentInfo",
    ]);
    if (
      missing.length || !Array.isArray(data.items) ||
      data.items.length < 1 || data.items.length > 20 ||
      !validContact(data.contact) ||
      !PAYMENT_METHODS.includes(String(data.paymentMethod)) ||
      !FULFILLMENTS.includes(String(data.fulfillment)) ||
      (auth.profile.role !== "ADMIN" && !validEmail(data.email)) ||
      bounded(data.customerName, 121).length > 120 ||
      String(data.email || "").length > 254 ||
      String(data.address || "").length > 500 ||
      String(data.fulfillmentInfo || "").length > 500 ||
      String(data.notes || "").length > 2000 ||
      (data.fulfillment === "Delivery" && !String(data.address || "").trim()) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(String(data.preferredDate)) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(data.preferredTime))
    ) return c.json({ error: "Valid order details and items are required." }, 400);

    // EATS_RIA_DAY2_RUSH_ORDER_POLICY: early guard; SQL is the final authority.
    const orderType = data.orderType ?? "REGULAR";
    if (orderType !== "REGULAR" && orderType !== "RUSH") {
      return c.json({ error: "Invalid order type." }, 400);
    }
    const dateString = String(data.preferredDate);
    const parsedDate = new Date(`${dateString}T00:00:00Z`);
    if (Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== dateString) {
      return c.json({ error: "Invalid preferred date." }, 400);
    }
    const advanceDays = orderType === "RUSH" ? 3 : 7;
    // STEP64B6: Cash on Pickup is not yet approved for Rush orders.
    // Keep this restriction until separate payment and fulfillment QA.
    if (orderType === "RUSH" && data.paymentMethod === "COD/COP") {
      return c.json(
        { error: "Rush orders currently require verified online payment." },
        400
      );
    }
    // Philippines has a fixed UTC+08 offset (no daylight saving time).
    const earliestManilaDate = new Date(
      Date.now() + 8 * 60 * 60 * 1000 + advanceDays * 24 * 60 * 60 * 1000,
    ).toISOString().slice(0, 10);
    if (dateString < earliestManilaDate) {
      return c.json({ error: `${orderType} orders require at least ${advanceDays} days advance booking.` }, 400);
    }

    
    if (data.paymentMethod === "COD/COP") {
      const { data: settings, error: settingsError } = await client()
        .from("business_settings")
        .select("cod_enabled, pateros_delivery_enabled")
        .eq("id", 1)
        .maybeSingle();

      if (settingsError || !settings) {
        return c.json(
          { error: "COD/COP availability could not be verified." },
          503
        );
      }

      if (settings.cod_enabled !== true) {
        return c.json(
          { error: "COD/COP is currently unavailable." },
          400
        );
      }

      if (
        data.fulfillment === "Delivery" &&
        settings.pateros_delivery_enabled !== true
      ) {
        return c.json(
          { error: "COD/COP delivery is currently unavailable." },
          400
        );
      }
    }

    // Reject malformed or missing online proof BEFORE any database writes or upload.
    const parsedProof = data.paymentProofData
      ? parseImageData(data.paymentProofData)
      : null;
    if (data.paymentProofData && !parsedProof) {
      return c.json({ error: "Invalid payment proof image." }, 400);
    }
    if (data.paymentMethod !== "COD/COP" && !parsedProof && auth.profile.role !== "ADMIN") {
      return c.json({ error: "A valid payment proof is required." }, 400);
    }

    const rawCheckoutId = String(data.checkoutRequestId || "");
    if (rawCheckoutId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawCheckoutId)) {
      return c.json({ error: "Invalid checkout request identifier." }, 400);
    }
    const checkoutId = rawCheckoutId || crypto.randomUUID();
    const customerUserId = auth.profile.role === "ADMIN"
      ? (data.customerId || null)
      : auth.user.id;
    let matchedCustomerUserId = customerUserId;
    if (auth.profile.role === "ADMIN" && !matchedCustomerUserId && String(data.email || "").trim()) {
      const matched = await client().from("profiles").select("user_id")
        .ilike("email", String(data.email)).maybeSingle();
      if (matched.error) return databaseError(c, matched.error, "Customer could not be checked.", 503);
      matchedCustomerUserId = matched.data?.user_id || null;
    }
    const ownerKey = auth.profile.role === "ADMIN"
      ? (matchedCustomerUserId || `guest-${crypto.randomUUID()}`)
      : auth.user.id;

    // Retry an already committed request without re-uploading proof files.
    const previous = await client().from("orders").select(orderSelect)
      .eq("checkout_request_id", checkoutId)
      .maybeSingle();
    if (previous.error) return databaseError(c, previous.error, "Checkout could not be checked.", 503);
    if (previous.data) {
      if (auth.profile.role !== "ADMIN" &&
          (previous.data.legacy_owner_key !== ownerKey ||
           previous.data.customer_user_id !== auth.user.id)) {
        return c.json({ error: "Checkout request already exists for another account." }, 409);
      }
      const referenceUpdates = auth.profile.role === "CUSTOMER"
        ? getReferencePathUpdates(data.items, `customers/${auth.user.id}/`)
        : getReferencePathUpdates(data.items, "no-customer-path/");
      if (!referenceUpdates) {
        return c.json({ error: "A reference image does not belong to this customer." }, 400);
      }
      const attachmentError = await persistReferencePathUpdates(
        client(), previous.data.id, referenceUpdates,
      );
      if (attachmentError) {
        return databaseError(c, attachmentError, "Order reference images could not be linked. Retry this checkout.", 503);
      }
      const refreshed = await client().from("orders").select(orderSelect)
        .eq("id", previous.data.id).single();
      if (refreshed.error) {
        return databaseError(c, refreshed.error, "Order could not be reloaded.", 503);
      }
      return c.json({ order: orderResponse(refreshed.data) });
    }

    // Quick API-side validation avoids unnecessary Storage uploads. SQL independently
    // checks options, availability and totals again inside the atomic transaction.
    const productIds = [...new Set(data.items.map((item: any) => Number(item.id)))];
    if (productIds.some((id) => !Number.isSafeInteger(id) || (id as number) < 1)) {
      return c.json({ error: "Invalid product identifiers." }, 400);
    }
    const products = await client().from("products")
      .select("*, categories(name, enabled), product_options(*)")
      .in("id", productIds);
    if (products.error) return databaseError(c, products.error, "Products could not be checked.", 503);
    const byId = new Map<number, any>((products.data || [])
      .map((row: any) => [Number(row.id), row]));
    const defaults: Record<string, string[]> = {
      SIZE: ["6 inch", "8 inch", "10 inch", "8 inch (+₱450)", "10 inch (+₱850)"],
      FLAVOR: ["Vanilla", "Chocolate", "Ube", "Red velvet"],
      FROSTING: ["Creamy Frosting", "Chocolate", "Whipped Cream", "Cream Cheese"],
      DESIGN: ["Standard design", "Personalized colors", "Fully customized"],
    };
    const relationalItems = [];
    for (const submitted of data.items) {
      if (!submitted || typeof submitted !== "object" || Array.isArray(submitted)) {
        return c.json({ error: "Invalid order item." }, 400);
      }
      const product = byId.get(Number(submitted.id));
      const quantity = Number(submitted.quantity);
      if (!product || !product.available || product.categories?.enabled === false ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > 20 ||
          (product.stock != null && quantity > Number(product.stock))) {
        return c.json({ error: "One or more order items are invalid or unavailable." }, 409);
      }
      const selected: Record<string, string> = {
        SIZE: String(submitted.size || "6 inch"),
        FLAVOR: String(submitted.flavor || "Vanilla"),
        FROSTING: String(submitted.frosting || "Creamy Frosting"),
        DESIGN: String(submitted.design || "Standard design"),
      };
      for (const [type, name] of Object.entries(selected)) {
        if (name.length > 80) return c.json({ error: `Invalid ${type.toLowerCase()} option.` }, 400);
        const declared = (product.product_options || []).filter(
          (option: any) => option.option_type === type,
        );
        const configured = declared.filter((option: any) => option.enabled);
        if (declared.length
          ? !configured.some((option: any) => option.name === name)
          : !defaults[type].includes(name)) {
          return c.json({ error: `Invalid ${type.toLowerCase()} option.` }, 409);
        }
      }
      const referenceImagePath = String(submitted.referenceImagePath || "");
      if (
        referenceImagePath &&
        (auth.profile.role !== "CUSTOMER" ||
          !REFERENCE_IMAGE_PATH.test(referenceImagePath) ||
          !referenceImagePath.startsWith(`customers/${auth.user.id}/`))
      ) {
        return c.json({ error: "The reference image does not belong to this customer." }, 400);
      }
      relationalItems.push({
        product_id: Number(product.id),
        quantity,
        size: selected.SIZE,
        flavor: selected.FLAVOR,
        frosting: selected.FROSTING,
        design: selected.DESIGN,
        message: bounded(submitted.message, 300),
        instructions: bounded(submitted.instructions, 1000),
        theme: bounded(submitted.theme, 200),
        colors: bounded(submitted.colors, 200),
        personalized_for: bounded(submitted.personalizedFor, 200),
        reference_name: bounded(submitted.referenceName, 255),
        reference_image_path: referenceImagePath,
      });
    }
    const referenceUpdates = auth.profile.role === "CUSTOMER"
      ? getReferencePathUpdates(data.items, `customers/${auth.user.id}/`)
      : getReferencePathUpdates(data.items, "no-customer-path/");
    if (!referenceUpdates) {
      return c.json({ error: "A reference image does not belong to this customer." }, 400);
    }

    const proofPath = parsedProof
      ? `${ownerKey}/${checkoutId}/${crypto.randomUUID()}/payment-proof.${parsedProof.extension}`
      : null;
    if (parsedProof && proofPath) {
      const upload = await client().storage.from(PROOF_BUCKET).upload(
        proofPath, parsedProof.bytes,
        { contentType: parsedProof.contentType, upsert: false },
      );
      if (upload.error) return c.json({ error: "Payment proof upload failed." }, 503);
    }

    const created = await client().rpc("eats_ria_create_authenticated_order", {
      p_actor_user_id: auth.user.id,
      p_checkout_request_id: checkoutId,
      p_order: {
        customer_user_id: matchedCustomerUserId,
        legacy_owner_key: ownerKey,
        customer_name: bounded(data.customerName, 120),
        customer_email: bounded(data.email, 254),
        customer_contact: String(data.contact),
        address_snapshot: bounded(data.address, 500),
        legacy_date: bounded(data.date, 80),
        preferred_date: data.preferredDate,
        preferred_time: data.preferredTime,
        order_type: orderType,
        fulfillment: data.fulfillment,
        courier: COURIERS.includes(String(data.courier)) ? data.courier : "Not applicable",
        fulfillment_info: bounded(data.fulfillmentInfo, 500),
        notes: bounded(data.notes, 2000),
      },
      p_items: relationalItems,
      p_payment_method: data.paymentMethod,
      p_proof_path: proofPath,
      p_proof_name: bounded(data.proofName || "Payment proof", 255),
      p_proof_mime_type: parsedProof?.contentType || null,
      p_proof_byte_size: parsedProof?.bytes.length || null,
    });
    if (created.error || !created.data?.order_id) {
      // Transport errors can occur AFTER SQL committed. Confirm state before
      // deleting a newly uploaded file, to avoid corrupting saved orders.
      const reconcile = await client().from("orders").select(orderSelect)
        .eq("checkout_request_id", checkoutId).maybeSingle();
      if (!reconcile.error && reconcile.data) {
        if (auth.profile.role !== "ADMIN" &&
            (reconcile.data.legacy_owner_key !== ownerKey ||
             reconcile.data.customer_user_id !== auth.user.id)) {
          if (proofPath) {
            const cleanup = await client().storage.from(PROOF_BUCKET).remove([proofPath]);
            if (cleanup.error) console.error("Failed to clean proof from rejected duplicate checkout.");
          }
          return c.json({ error: "Checkout request already exists for another account." }, 409);
        }
        const payment = Array.isArray(reconcile.data.payments)
          ? reconcile.data.payments[0] : reconcile.data.payments;
        const existingProof = Array.isArray(payment?.payment_proofs)
          ? payment.payment_proofs[0] : payment?.payment_proofs;
        if (proofPath && existingProof?.storage_path !== proofPath) {
          const cleanup = await client().storage.from(PROOF_BUCKET).remove([proofPath]);
          if (cleanup.error) console.error("Could not clean unused concurrent proof upload.");
        }
        const attachmentError = await persistReferencePathUpdates(
          client(), reconcile.data.id, referenceUpdates,
        );
        if (attachmentError) {
          return databaseError(c, attachmentError, "Order reference images could not be linked. Retry this checkout.", 503);
        }
        const refreshed = await client().from("orders").select(orderSelect)
          .eq("id", reconcile.data.id).single();
        if (refreshed.error) {
          return databaseError(c, refreshed.error, "Order could not be reloaded.", 503);
        }
        return c.json({ order: orderResponse(refreshed.data) }, 200);
      }
      if (!reconcile.error && proofPath) {
        const cleanup = await client().storage.from(PROOF_BUCKET).remove([proofPath]);
        if (cleanup.error) console.error("Failed to remove unreferenced proof upload.");
      }
      if (reconcile.error) {
        console.error("Cannot reconcile checkout after RPC failure; leaving proof for manual review.");
      }
      return c.json({ error: "Checkout status could not be verified. Check order history before retrying with the same request ID." }, 503);
    }
    // Another concurrent request may have committed first. Remove only our own new upload.
    if (created.data.created === false && proofPath) {
      const cleanup = await client().storage.from(PROOF_BUCKET).remove([proofPath]);
      if (cleanup.error) console.error("Failed to clean duplicate retry's unused proof upload.");
    }
    const attachmentError = await persistReferencePathUpdates(
      client(), created.data.order_id, referenceUpdates,
    );
    if (attachmentError) {
      return databaseError(c, attachmentError, "Order was saved but its reference image could not be linked. Retry this checkout.", 503);
    }
    const saved = await client().from("orders").select(orderSelect)
      .eq("id", created.data.order_id).single();
    if (saved.error || !saved.data) {
      return c.json({
        error: "Order was recorded but could not be displayed. Refresh order history; do not resubmit with a new checkout ID.",
      }, 503);
    }
    return c.json({ order: orderResponse(saved.data) }, created.data.created ? 201 : 200);
  });

  app.patch(`${PREFIX}/orders/:orderId/cancel`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    const existing = await client().from("orders").select("status")
      .eq("id", c.req.param("orderId"))
      .eq("customer_user_id", auth.user.id).maybeSingle();
    if (existing.error || !existing.data) return c.json({ error: "Order not found." }, 404);
    if (!["PENDING PAYMENT VERIFICATION", "PENDING ADMIN CONFIRMATION", "ORDER CONFIRMED", "PREPARING"].includes(existing.data.status)) {
      return c.json({ error: "This order can no longer be cancelled." }, 409);
    }
    const updated = await client().from("orders").update({ status: "CANCELLED" })
      .eq("id", c.req.param("orderId"))
      .eq("customer_user_id", auth.user.id)
      .select(orderSelect).single();
    return updated.error
      ? databaseError(c, updated.error, "Cancellation could not be saved.")
      : c.json({ order: orderResponse(updated.data) });
  });

  app.get(`${PREFIX}/reviews/:productId`, async (c) => {
    const result = await client().from("reviews").select("*")
      .eq("product_id", Number(c.req.param("productId")))
      .eq("status", "PUBLISHED").order("created_at", { ascending: false });
    return result.error
      ? databaseError(c, result.error, "Reviews could not be loaded.")
      : c.json({ reviews: (result.data || []).map(reviewResponse) });
  });

  app.get(`${PREFIX}/account/reviews`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    const result = await client().from("reviews").select("*")
      .eq("user_id", auth.user.id).order("created_at", { ascending: false });
    return result.error
      ? databaseError(c, result.error, "Reviews could not be loaded.")
      : c.json({ reviews: (result.data || []).map(reviewResponse) });
  });

  app.post(`${PREFIX}/reviews/:productId`, async (c) => {
    const auth = await requireUser(c);
    if ("response" in auth) return auth.response;
    const productId = Number(c.req.param("productId"));
    const data = await jsonBody(c);
    const rating = Number(data.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !String(data.text || "").trim()) {
      return c.json({ error: "A 1–5 star rating and written review are required." }, 400);
    }
    if (data.photo && !parseImageData(data.photo)) {
      return c.json({ error: "Review photos must be JPG or PNG files up to 2 MB." }, 400);
    }
    let qualifying = client().from("orders")
      .select("id, order_items!inner(product_id)")
      .eq("customer_user_id", auth.user.id)
      .eq("status", "COMPLETED")
      .eq("order_items.product_id", productId);
    if (data.orderId) qualifying = qualifying.eq("id", data.orderId);
    const order = await qualifying.limit(1).maybeSingle();
    if (order.error || !order.data) {
      return c.json({ error: "Only customers with a completed purchase can review this product." }, 403);
    }
    const inserted = await client().from("reviews").insert({
      product_id: productId,
      user_id: auth.user.id,
      legacy_user_id: auth.user.id,
      order_id: order.data.id,
      display_name: auth.profile.full_name,
      anonymous_display: Boolean(data.anonymous),
      rating,
      review_text: String(data.text).trim(),
      photo_data_or_url: String(data.photo || ""),
      status: "PUBLISHED",
    }).select().single();
    return inserted.error
      ? databaseError(c, inserted.error, "Review could not be saved.", inserted.error.code === "23505" ? 409 : 500)
      : c.json({ review: reviewResponse(inserted.data) }, 201);
  });

  app.get(`${PREFIX}/admin/reviews`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const result = await client().from("reviews")
      .select("*, profiles(full_name,email,photo_url), products(name,image_url)")
      .order("created_at", { ascending: false });
    if (result.error) return databaseError(c, result.error, "Reviews could not be loaded.");
    return c.json({
      reviews: (result.data || []).map((row: any) => ({
        ...reviewResponse(row, true),
        customerName: row.profiles?.full_name || row.display_name,
        customerEmail: row.profiles?.email || "",
        customerPhoto: row.profiles?.photo_url || "",
        productName: row.products?.name || `Product ${row.product_id}`,
        productImage: row.products?.image_url || "",
      })),
    });
  });

  app.patch(`${PREFIX}/admin/reviews/:productId/:userId`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (!["PUBLISHED", "HIDDEN"].includes(String(data.status))) {
      return c.json({ error: "Review status must be PUBLISHED or HIDDEN." }, 400);
    }
    const result = await client().from("reviews").update({ status: data.status })
      .eq("product_id", Number(c.req.param("productId")))
      .eq("legacy_user_id", c.req.param("userId")).select().single();
    return result.error
      ? databaseError(c, result.error, "Review could not be updated.")
      : c.json({ review: reviewResponse(result.data) });
  });

  app.delete(`${PREFIX}/admin/reviews/:productId/:userId`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const result = await client().from("reviews").delete()
      .eq("product_id", Number(c.req.param("productId")))
      .eq("legacy_user_id", c.req.param("userId")).select("id");
    if (result.error || !result.data?.length) return c.json({ error: "Review not found." }, 404);
    return c.json({ success: true });
  });

  // Only this admin-only route can approve pending orders. The PostgreSQL RPC
  // checks the admin again and commits payment verification plus order status atomically.
  app.post(`${PREFIX}/admin/orders/:userId/:orderId/confirm`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (Object.keys(data).some((field) => field !== "verifiedDownpaymentAmount")) {
      return c.json({ error: "Unexpected confirmation details." }, 400);
    }
    const amount = Number(data.verifiedDownpaymentAmount ?? 0);
    if (!Number.isFinite(amount) || amount < 0 || amount > 1000000) {
      return c.json({ error: "Invalid verified downpayment amount." }, 400);
    }
    const confirmed = await client().rpc("eats_ria_admin_confirm_order", {
      p_order_id: c.req.param("orderId"),
      p_owner_key: c.req.param("userId"),
      p_admin_user_id: auth.user.id,
      p_verified_downpayment_amount: amount,
    });
    if (confirmed.error) return databaseError(c, confirmed.error, "Order could not be confirmed.", 409);
    const saved = await client().from("orders").select(orderSelect)
      .eq("id", c.req.param("orderId")).single();
    return saved.error
      ? databaseError(c, saved.error, "Confirmed order could not be reloaded.")
      : c.json({ order: orderResponse(saved.data) });
  });

  app.patch(`${PREFIX}/admin/orders/:userId/:orderId`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    const allowed = new Set([
      "customerName", "contact", "status", "paymentMethod", "paymentStatus",
      "fulfillment", "courier", "fulfillmentInfo", "notes",
    ]);
    const unsupported = Object.keys(data).filter((key) => !allowed.has(key));
    if (unsupported.length) return c.json({ error: `Unsupported order fields: ${unsupported.join(", ")}` }, 400);
    if (
      data.status && !ORDER_STATUSES.includes(data.status) ||
      data.paymentStatus && !PAYMENT_STATUSES.includes(data.paymentStatus) ||
      data.paymentMethod && !PAYMENT_METHODS.includes(data.paymentMethod) ||
      data.fulfillment && !FULFILLMENTS.includes(data.fulfillment) ||
      data.courier && !COURIERS.includes(data.courier) ||
      data.contact && !validContact(data.contact)
    ) return c.json({ error: "One or more order changes are invalid." }, 400);
    const existingOrder = await client().from("orders")
      .select("status, payments(method, status)")
      .eq("id", c.req.param("orderId"))
      .eq("legacy_owner_key", c.req.param("userId"))
      .maybeSingle();
    if (existingOrder.error || !existingOrder.data) {
      return c.json({ error: "Order not found." }, 404);
    }
    const existingStatus = String(existingOrder.data.status);
    const existingPayments = existingOrder.data.payments;
    const existingPayment = Array.isArray(existingPayments)
      ? existingPayments[0] : existingPayments;
    // STEP64A17: Allow unchanged fields for existing COP orders only.
    // Never convert another order to COD/COP using the edit endpoint.
    const existingIsCop = existingPayment?.method === "COD/COP";

    if (
      (data.paymentMethod === "COD/COP" && !existingIsCop) ||
      (data.paymentStatus === "COD/COP" &&
        (!existingIsCop || existingPayment?.status !== "COD/COP"))
    ) {
      return c.json(
        { error: "COD/COP cannot be newly assigned through Admin Edit." },
        400
      );
    }

    // Cash collection must not be recorded by a generic order edit.
    if (
      existingIsCop &&
      (
        (data.paymentMethod !== undefined &&
          data.paymentMethod !== existingPayment.method) ||
        (data.paymentStatus !== undefined &&
          data.paymentStatus !== existingPayment.status)
      )
    ) {
      return c.json(
        { error: "COP payment changes require a separate verified workflow." },
        409
      );
    }

    // Preserve existing COP values without rewriting payment rows.
    if (existingIsCop) {
      delete data.paymentMethod;
      delete data.paymentStatus;
    }
    if ((data.paymentStatus === "DOWNPAYMENT VERIFIED" || data.paymentStatus === "PAID") &&
        data.paymentStatus !== existingPayment?.status) {
      return c.json({ error: "Payment approval requires the protected admin confirmation process." }, 409);
    }
    const isPending = existingStatus === "PENDING PAYMENT VERIFICATION" ||
      existingStatus === "PENDING ADMIN CONFIRMATION";
    if (isPending && data.status !== undefined &&
      data.status !== existingStatus && data.status !== "CANCELLED") {
      return c.json({ error: "Pending orders require admin verification/approval before confirmation." }, 409);
    }
    if (data.status === "PENDING PAYMENT VERIFICATION" ||
        data.status === "PENDING ADMIN CONFIRMATION") {
      if (!isPending || data.status !== existingStatus) {
        return c.json({ error: "An existing order cannot be reset to a pending status." }, 409);
      }
    }
    if (isPending && data.paymentMethod !== undefined) {
      return c.json({ error: "Payment method cannot change while approval is pending." }, 409);
    }
    const orderChanges: Record<string, unknown> = {};
    if (data.customerName !== undefined) orderChanges.customer_name = String(data.customerName).trim();
    if (data.contact !== undefined) orderChanges.customer_contact = data.contact;
    if (data.status !== undefined) orderChanges.status = data.status;
    if (data.fulfillment !== undefined) orderChanges.fulfillment = data.fulfillment;
    if (data.courier !== undefined) orderChanges.courier = data.courier;
    if (data.fulfillmentInfo !== undefined) orderChanges.fulfillment_info = String(data.fulfillmentInfo).trim();
    if (data.notes !== undefined) orderChanges.notes = String(data.notes).trim();
    const order = Object.keys(orderChanges).length
      ? await client().from("orders").update(orderChanges)
        .eq("id", c.req.param("orderId"))
        .eq("legacy_owner_key", c.req.param("userId")).select("id").single()
      : { data: { id: c.req.param("orderId") }, error: null };
    if (order.error) return databaseError(c, order.error, "Order could not be updated.");
    if (data.paymentMethod !== undefined || data.paymentStatus !== undefined) {
      const paymentChanges: Record<string, unknown> = {};
      if (data.paymentMethod !== undefined) paymentChanges.method = data.paymentMethod;
      if (data.paymentStatus !== undefined) paymentChanges.status = data.paymentStatus;
      const payment = await client().from("payments").update(paymentChanges)
        .eq("order_id", c.req.param("orderId"));
      if (payment.error) return databaseError(c, payment.error, "Payment could not be updated.");
    }
    const saved = await client().from("orders").select(orderSelect)
      .eq("id", c.req.param("orderId")).single();
    return saved.error
      ? databaseError(c, saved.error, "Order could not be reloaded.")
      : c.json({ order: orderResponse(saved.data) });
  });

  app.delete(`${PREFIX}/admin/orders/:userId/:orderId`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    // V1.17C: Prevent irreversible order and payment-proof deletion.
    return c.json({ error: "Permanent order deletion is disabled." }, 403);
    const orderId = c.req.param("orderId");
    const owned = await client().from("orders").select("id")
      .eq("id", orderId)
      .eq("legacy_owner_key", c.req.param("userId"))
      .maybeSingle();
    if (owned.error || !owned.data) return c.json({ error: "Order not found." }, 404);
    const proof = await client().from("payment_proofs")
      .select("storage_bucket,storage_path,payments!inner(order_id)")
      .eq("payments.order_id", orderId).maybeSingle();
    if (proof.error) return databaseError(c, proof.error, "Order proof could not be checked.");
    if (proof.data) {
      const removed = await client().storage
        .from(proof.data.storage_bucket)
        .remove([proof.data.storage_path]);
      if (removed.error) {
        return c.json({ error: "The payment proof could not be removed, so the order was retained." }, 503);
      }
    }
    const removed = await client().from("orders").delete()
      .eq("id", orderId)
      .eq("legacy_owner_key", c.req.param("userId")).select("id");
    if (removed.error || !removed.data?.length) return c.json({ error: "Order not found." }, 404);
    return c.json({
      success: true,
      paymentProofDisposition: proof.data ? "deleted" : "not_present",
      retention: "The order and proof were deleted. Customer profiles and reviews are retained.",
    });
  });

  app.get(`${PREFIX}/admin/orders/:userId/:orderId/payment-proof`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const owned = await client().from("orders").select("id")
      .eq("id", c.req.param("orderId"))
      .eq("legacy_owner_key", c.req.param("userId"))
      .maybeSingle();
    if (owned.error || !owned.data) return c.json({ error: "Order not found." }, 404);
    const proof = await client().from("payment_proofs")
      .select("storage_bucket,storage_path,payments!inner(order_id)")
      .eq("payments.order_id", c.req.param("orderId")).maybeSingle();
    if (proof.error || !proof.data) return c.json({ error: "No payment receipt uploaded." }, 404);
    const signed = await client().storage.from(proof.data.storage_bucket)
      .createSignedUrl(proof.data.storage_path, 5 * 60);
    return signed.error || !signed.data?.signedUrl
      ? c.json({ error: "The payment receipt is missing or could not be opened." }, 404)
      : c.json({ paymentProofUrl: signed.data.signedUrl, expiresIn: 5 * 60 });
  });


  // STEP25: an admin must be authenticated to upload, change or delete an image.
  app.put(`${PREFIX}/admin/flavor-images/:flavor`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const flavor = decodeURIComponent(c.req.param("flavor"));
    const slug = FLAVOR_IMAGE_SLUGS[flavor];
    if (!slug) return c.json({ error: "Unknown flavor." }, 400);
    const body = await jsonBody(c);
    const parsed = parseImageData(body.imageData);
    if (!parsed) return c.json({ error: "Upload a valid JPEG or PNG image up to 2 MB." }, 400);
    try {
      const previous = (await listFlavorImageObjects()).filter((item: any) =>
        String(item.name).startsWith(`${slug}-`));
      const path = `flavors/${slug}-${crypto.randomUUID()}.${parsed.extension}`;
      const uploaded = await client().storage.from(FLAVOR_IMAGE_BUCKET).upload(path, parsed.bytes, {
        contentType: parsed.contentType, cacheControl: "3600", upsert: false,
      });
      if (uploaded.error) return databaseError(c, uploaded.error, "Flavor image could not be uploaded.", 503);
      if (previous.length) {
        const cleanup = await client().storage.from(FLAVOR_IMAGE_BUCKET)
          .remove(previous.map((item: any) => `flavors/${item.name}`));
        if (cleanup.error) console.error("STEP25: old flavor image cleanup failed:", cleanup.error.message);
      }
      return c.json({ flavorImages: await readFlavorImages() });
    } catch (error) {
      return databaseError(c, error, "Flavor image could not be saved.", 503);
    }
  });

  app.delete(`${PREFIX}/admin/flavor-images/:flavor`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const slug = FLAVOR_IMAGE_SLUGS[decodeURIComponent(c.req.param("flavor"))];
    if (!slug) return c.json({ error: "Unknown flavor." }, 400);
    try {
      const existing = (await listFlavorImageObjects()).filter((item: any) =>
        String(item.name).startsWith(`${slug}-`));
      if (existing.length) {
        const removed = await client().storage.from(FLAVOR_IMAGE_BUCKET)
          .remove(existing.map((item: any) => `flavors/${item.name}`));
        if (removed.error) return databaseError(c, removed.error, "Flavor image could not be removed.", 503);
      }
      return c.json({ flavorImages: await readFlavorImages() });
    } catch (error) {
      return databaseError(c, error, "Flavor image removal failed.", 503);
    }
  });

  app.put(`${PREFIX}/admin/options/availability`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (!validateIngredientAvailability(data)) {
      return c.json({ error: "Valid availability settings and at least one enabled option per group are required." }, 400);
    }
    try {
      await persistIngredientAvailability(data);
      return c.json({ ingredientAvailability: { flavors: data.flavors, frostings: data.frostings } });
    } catch (error) {
      return databaseError(c, error, "Ingredient availability could not be saved.", 503);
    }
  });

  app.put(`${PREFIX}/admin/store`, async (c) => {
    const auth = await requireOperations(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    if (data.categories && typeof data.categories === "object") {
      const names = Object.keys(data.categories);
      const categoryRows = names.map((name, index) => ({
        name,
        slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 8)}`,
        enabled: data.categories[name] !== false,
        display_order: index,
      }));
      for (const row of categoryRows) {
        const existing = await client().from("categories").select("id")
          .eq("name", row.name).maybeSingle();
        const result = existing.data
          ? await client().from("categories").update({
            enabled: row.enabled,
            display_order: row.display_order,
          }).eq("id", existing.data.id)
          : await client().from("categories").insert(row);
        if (result.error) return databaseError(c, result.error, "Categories could not be saved.");
      }
    }
    if (Array.isArray(data.catalog)) {
      for (const [index, product] of data.catalog.entries()) {
        let category = await client().from("categories").select("id")
          .eq("name", product.category).maybeSingle();
        if (!category.data) {
          category = await client().from("categories").insert({
            name: product.category,
            slug: `${String(product.category).toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${index}`,
            display_order: index,
          }).select("id").single();
        }
        if (category.error || !category.data) return databaseError(c, category.error, "Product category could not be saved.");
        const saved = await client().from("products").upsert({
          id: Number(product.id),
          category_id: category.data.id,
          name: product.name,
          description: product.description || "",
          base_price: Number(product.price),
          image_url: product.image || "",
          media: Array.isArray(product.media) ? product.media : [],
          tag: product.tag || null,
          available: product.available !== false,
          stock: product.stock ?? null,
        }, { onConflict: "id" });
        if (saved.error) return databaseError(c, saved.error, "Products could not be saved.");
        if (Array.isArray(product.flavors)) {
          for (const [optionIndex, flavor] of product.flavors.entries()) {
            const option = await client().from("product_options").upsert({
              product_id: Number(product.id),
              option_type: "FLAVOR",
              name: flavor,
              price_delta: 0,
              enabled: true,
              display_order: optionIndex,
            }, { onConflict: "product_id,option_type,name", ignoreDuplicates: true });
            if (option.error) return databaseError(c, option.error, "Product flavors could not be saved.");
          }
        }
      }
      const submittedIds = data.catalog.map((product: any) => Number(product.id));
      if (submittedIds.length) {
        const disabled = await client().from("products")
          .update({ available: false })
          .not("id", "in", `(${submittedIds.join(",")})`);
        if (disabled.error) {
          return databaseError(c, disabled.error, "Removed products could not be disabled.");
        }
      }
    }
    if (data.ingredientAvailability !== undefined) {
      if (!validateIngredientAvailability(data.ingredientAvailability)) {
        return c.json({ error: "Invalid ingredient availability settings." }, 400);
      }
      try {
        await persistIngredientAvailability(data.ingredientAvailability);
      } catch (error) {
        return databaseError(c, error, "New product ingredient settings could not be saved.", 503);
      }
    }
    if (data.business && typeof data.business === "object") {
      const b = data.business;
      const settings = await client().from("business_settings").upsert({
        id: 1,
        business_name: b.businessName || "EATS Ria",
        contact: b.contact || "",
        email: b.email || "",
        address: b.address || "",
        description: b.description || "",
        gcash: b.gcash || "",
        metrobank: b.metrobank || "",
        maribank: b.maribank || "",
        cod_enabled: b.cod !== false,
        pateros_delivery_enabled: b.paterosDelivery !== false,
        delivery_notes: b.deliveryNotes || "",
        cancellation_policy: b.cancellation || "",
        processing_policy: b.processing || "",
        admin_name: b.adminName || "",
        admin_email: b.adminEmail || "",
        order_notifications: b.orderNotifications !== false,
        payment_notifications: b.paymentNotifications !== false,
        customer_updates: b.customerUpdates !== false,
        admin_photo_url: b.adminPhoto || "",
        website_logo_url: b.websiteLogo || "",
        business_cover_photo_url: b.businessCoverPhoto || "",
      }, { onConflict: "id" });
      if (settings.error) return databaseError(c, settings.error, "Settings could not be saved.");
      const courierNames = String(b.couriers || "")
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);
      const cleared = await client().from("business_couriers").delete()
        .eq("settings_id", 1);
      if (cleared.error) return databaseError(c, cleared.error, "Couriers could not be replaced.");
      if (courierNames.length) {
        const courierResult = await client().from("business_couriers").insert(
          courierNames.map((name, index) => ({
            settings_id: 1,
            courier_name: name,
            enabled: true,
            display_order: index,
          })),
        );
        if (courierResult.error) return databaseError(c, courierResult.error, "Couriers could not be saved.");
      }
    }
    return c.json({ success: true });
  });

  app.get(`${PREFIX}/admin/customers`, async (c) => {
    const auth = await requireAdmin(c);
    if ("response" in auth) return auth.response;
    const result = await client().from("profiles").select("*").order("created_at");
    return result.error
      ? databaseError(c, result.error, "Customers could not be loaded.")
      : c.json({ customers: (result.data || []).map(profileResponse) });
  });

  app.patch(`${PREFIX}/admin/customers/:userId`, async (c) => {
    const auth = await requireAdmin(c);
    if ("response" in auth) return auth.response;
    const data = await jsonBody(c);
    const result = await client().from("profiles")
      .update({ active: data.active })
      .eq("user_id", c.req.param("userId")).select().single();
    return result.error
      ? databaseError(c, result.error, "Customer could not be updated.")
      : c.json({ profile: profileResponse(result.data) });
  });
}
