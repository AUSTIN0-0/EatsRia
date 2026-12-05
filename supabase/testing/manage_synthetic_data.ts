import { createClient } from "jsr:@supabase/supabase-js@2.49.8";

const blockedProjectRefs = new Set([
  "thiihfetzbhpscpxemlu",
  ...(Deno.env.get("BLOCKED_PROJECT_REFS") || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
]);
const url = Deno.env.get("TEST_SUPABASE_URL") || "";
const serviceRoleKey = Deno.env.get("TEST_SUPABASE_SERVICE_ROLE_KEY") || "";
const expectedRef = Deno.env.get("EXPECTED_TEST_PROJECT_REF") || "";
const command = Deno.args[0];
const projectRef = new URL(url).hostname.split(".")[0];

if (!url || !serviceRoleKey || !expectedRef) {
  throw new Error(
    "TEST_SUPABASE_URL, TEST_SUPABASE_SERVICE_ROLE_KEY, and EXPECTED_TEST_PROJECT_REF are required.",
  );
}
if (projectRef !== expectedRef || blockedProjectRefs.has(projectRef)) {
  throw new Error(
    `Refusing to operate on project ${projectRef || "(unknown)"}. Confirm the isolated testing project reference.`,
  );
}
if (!["seed", "cleanup"].includes(command)) {
  throw new Error("Usage: deno run ... manage_synthetic_data.ts seed|cleanup");
}

const adminEmail = Deno.env.get("TEST_ADMIN_EMAIL") ||
  "admin.synthetic@eats-ria.invalid";
const customerEmail = Deno.env.get("TEST_CUSTOMER_EMAIL") ||
  "customer.synthetic@eats-ria.invalid";
const adminPassword = Deno.env.get("TEST_ADMIN_PASSWORD");
const customerPassword = Deno.env.get("TEST_CUSTOMER_PASSWORD");
if (!adminPassword || !customerPassword) {
  throw new Error("TEST_ADMIN_PASSWORD and TEST_CUSTOMER_PASSWORD are required.");
}

const client = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const productIds = [990001, 990002];
const seedOrderId = "EATS-TEST-SEED-001";
const proofPath = `synthetic/${seedOrderId}/payment-proof.png`;
const tinyPng = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  ),
  (character) => character.charCodeAt(0),
);

const fail = (message: string, error?: any): never => {
  throw new Error(`${message}${error?.message ? `: ${error.message}` : ""}`);
};

const findUser = async (email: string) => {
  for (let page = 1; page <= 10; page += 1) {
    const result = await client.auth.admin.listUsers({ page, perPage: 100 });
    if (result.error) fail("Could not list test users", result.error);
    const found = result.data.users.find((user) => user.email === email);
    if (found) return found;
    if (result.data.users.length < 100) break;
  }
  return null;
};

const ensureUser = async (
  email: string,
  password: string,
  role: "ADMIN" | "CUSTOMER",
  fullName: string,
) => {
  const existing = await findUser(email);
  if (existing) {
    const updated = await client.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      app_metadata: { role },
      user_metadata: { full_name: fullName, contact: "09170000001" },
    });
    if (updated.error) fail(`Could not update ${role} test user`, updated.error);
    return existing.id;
  }
  const created = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role },
    user_metadata: { full_name: fullName, contact: "09170000001" },
  });
  if (created.error || !created.data.user) {
    fail(`Could not create ${role} test user`, created.error);
  }
  return created.data.user.id;
};

const cleanup = async () => {
  const [admin, customer] = await Promise.all([
    findUser(adminEmail),
    findUser(customerEmail),
  ]);
  await client.storage.from("payment-proofs").remove([proofPath]);
  await client.from("reviews").delete().in("product_id", productIds);
  await client.from("orders").delete().or(
    `id.eq.${seedOrderId},legacy_owner_key.like.synthetic-%`,
  );
  if (customer) {
    await client.from("carts").delete().eq("user_id", customer.id);
    await client.from("addresses").delete().eq("user_id", customer.id);
    await client.from("profiles").delete().eq("user_id", customer.id);
  }
  if (admin) await client.from("profiles").delete().eq("user_id", admin.id);
  await client.from("products").delete().in("id", productIds);
  const category = await client.from("categories").select("id")
    .eq("name", "Synthetic Test Cakes").maybeSingle();
  if (category.data) {
    await client.from("categories").delete().eq("id", category.data.id);
  }
  if (customer) await client.auth.admin.deleteUser(customer.id);
  if (admin) await client.auth.admin.deleteUser(admin.id);
  console.log(`Synthetic data removed from ${projectRef}.`);
};

const seed = async () => {
  const [adminId, customerId] = await Promise.all([
    ensureUser(
      adminEmail,
      adminPassword,
      "ADMIN",
      "Synthetic Admin",
    ),
    ensureUser(
      customerEmail,
      customerPassword,
      "CUSTOMER",
      "Synthetic Customer",
    ),
  ]);
  const profiles = await client.from("profiles").upsert([
    {
      user_id: adminId,
      role: "ADMIN",
      email: adminEmail,
      full_name: "Synthetic Admin",
      contact: "09170000001",
      active: true,
    },
    {
      user_id: customerId,
      role: "CUSTOMER",
      email: customerEmail,
      full_name: "Synthetic Customer",
      contact: "09170000002",
      active: true,
      terms_accepted_at: new Date().toISOString(),
    },
  ], { onConflict: "user_id" });
  if (profiles.error) fail("Could not seed profiles", profiles.error);

  const category = await client.from("categories").upsert({
    name: "Synthetic Test Cakes",
    slug: "synthetic-test-cakes",
    enabled: true,
    display_order: 999,
  }, { onConflict: "name" }).select("id").single();
  if (category.error) fail("Could not seed category", category.error);

  const products = await client.from("products").upsert([
    {
      id: productIds[0],
      category_id: category.data.id,
      name: "Synthetic Vanilla Test Cake",
      description: "Synthetic product for relational API testing only.",
      base_price: 500,
      image_url: "/assets/catalog/birthday-classic.jpg",
      available: true,
      stock: 100,
    },
    {
      id: productIds[1],
      category_id: category.data.id,
      name: "Synthetic Chocolate Test Cake",
      description: "Synthetic product for checkout and review tests only.",
      base_price: 650,
      image_url: "/assets/catalog/birthday-chocolate.jpg",
      available: true,
      stock: 100,
    },
  ], { onConflict: "id" });
  if (products.error) fail("Could not seed products", products.error);

  const options = await client.from("product_options").upsert([
    {
      product_id: productIds[0],
      option_type: "FLAVOR",
      name: "Synthetic Vanilla",
      price_delta: 0,
      enabled: true,
      display_order: 0,
    },
    {
      product_id: productIds[1],
      option_type: "FLAVOR",
      name: "Synthetic Chocolate",
      price_delta: 0,
      enabled: true,
      display_order: 0,
    },
  ], { onConflict: "product_id,option_type,name" });
  if (options.error) fail("Could not seed product options", options.error);

  const address = await client.from("addresses").upsert({
    user_id: customerId,
    legacy_id: "synthetic-home",
    label: "Synthetic Home",
    full_name: "Synthetic Customer",
    contact: "09170000002",
    house: "100",
    street: "Test Street",
    barangay: "Test Barangay",
    city: "Taguig",
    province: "Metro Manila",
    postal_code: "1630",
    notes: "Synthetic address only",
    is_default: true,
  }, { onConflict: "user_id,legacy_id" });
  if (address.error) fail("Could not seed address", address.error);

  const cart = await client.from("carts").upsert(
    { user_id: customerId },
    { onConflict: "user_id" },
  ).select("id").single();
  if (cart.error) fail("Could not seed cart", cart.error);
  await client.from("cart_items").delete().eq("cart_id", cart.data.id);
  const cartItem = await client.from("cart_items").insert({
    cart_id: cart.data.id,
    product_id: productIds[0],
    legacy_signature: "990001|Synthetic Vanilla|6 inch|Creamy Frosting|Standard|",
    quantity: 1,
    quoted_unit_price: 500,
    flavor: "Synthetic Vanilla",
    size: "6 inch",
    frosting: "Creamy Frosting",
    design: "Standard",
  });
  if (cartItem.error) fail("Could not seed cart item", cartItem.error);

  const order = await client.from("orders").upsert({
    id: seedOrderId,
    customer_user_id: customerId,
    legacy_owner_key: customerId,
    customer_name: "Synthetic Customer",
    customer_email: customerEmail,
    customer_contact: "09170000002",
    address_snapshot: "100 Test Street, Test Barangay, Taguig",
    preferred_date: "2030-01-15",
    preferred_time: "10:00",
    total: 500,
    fulfillment: "Delivery",
    courier: "EATS Ria Delivery",
    fulfillment_info: "Synthetic delivery address",
    status: "PENDING PAYMENT VERIFICATION",
    notes: "Synthetic seed order",
  }, { onConflict: "id" });
  if (order.error) fail("Could not seed order", order.error);
  await client.from("order_items").upsert({
    order_id: seedOrderId,
    line_number: 1,
    product_id: productIds[0],
    product_name: "Synthetic Vanilla Test Cake",
    category_name: "Synthetic Test Cakes",
    product_image_url: "/assets/catalog/birthday-classic.jpg",
    unit_price: 500,
    quantity: 1,
    flavor: "Synthetic Vanilla",
    size: "6 inch",
    frosting: "Creamy Frosting",
    design: "Standard",
  }, { onConflict: "order_id,line_number" });
  const payment = await client.from("payments").upsert({
    order_id: seedOrderId,
    method: "GCash",
    status: "FOR VERIFICATION",
    amount: 500,
    required_downpayment_amount: 50,
    verified_downpayment_amount: 0,
  }, { onConflict: "order_id" }).select("id").single();
  if (payment.error) fail("Could not seed payment", payment.error);
  const uploaded = await client.storage.from("payment-proofs").upload(
    proofPath,
    tinyPng,
    { contentType: "image/png", upsert: true },
  );
  if (uploaded.error) fail("Could not seed synthetic proof", uploaded.error);
  const proof = await client.from("payment_proofs").upsert({
    payment_id: payment.data.id,
    storage_bucket: "payment-proofs",
    storage_path: proofPath,
    original_filename: "synthetic-proof.png",
    mime_type: "image/png",
    byte_size: tinyPng.length,
  }, { onConflict: "payment_id" });
  if (proof.error) fail("Could not seed proof metadata", proof.error);

  const confirmed = await client.rpc("eats_ria_admin_confirm_order", {
    p_order_id: seedOrderId,
    p_owner_key: customerId,
    p_admin_user_id: adminId,
    p_verified_downpayment_amount: 50,
  });
  if (confirmed.error) fail("Could not confirm synthetic order", confirmed.error);
  const completed = await client.from("orders").update({ status: "COMPLETED" })
    .eq("id", seedOrderId);
  if (completed.error) fail("Could not complete synthetic order", completed.error);

  const review = await client.from("reviews").upsert({
    product_id: productIds[0],
    user_id: customerId,
    legacy_user_id: customerId,
    order_id: seedOrderId,
    display_name: "Synthetic Customer",
    rating: 5,
    review_text: "Synthetic review used only for relational testing.",
    status: "PUBLISHED",
  }, { onConflict: "product_id,legacy_user_id" });
  if (review.error) fail("Could not seed review", review.error);

  console.log(`Synthetic relational data seeded in ${projectRef}.`);
  console.log(`Admin: ${adminEmail}`);
  console.log(`Customer: ${customerEmail}`);
};

if (command === "cleanup") await cleanup();
else await seed();
