import { createClient } from "jsr:@supabase/supabase-js@2.49.8";

const productionRef = "thiihfetzbhpscpxemlu";
const url = Deno.env.get("TEST_SUPABASE_URL") || "";
const anonKey = Deno.env.get("TEST_SUPABASE_ANON_KEY") || "";
const backendUrl = Deno.env.get("TEST_BACKEND_URL") || "";
const expectedRef = Deno.env.get("EXPECTED_TEST_PROJECT_REF") || "";
const projectRef = new URL(url).hostname.split(".")[0];
if (
  !url || !anonKey || !backendUrl || !expectedRef ||
  projectRef !== expectedRef || projectRef === productionRef ||
  !backendUrl.includes(expectedRef)
) {
  throw new Error("Testing environment guard failed. Refusing to run API tests.");
}

const customerEmail = Deno.env.get("TEST_CUSTOMER_EMAIL") ||
  "customer.synthetic@eats-ria.invalid";
const adminEmail = Deno.env.get("TEST_ADMIN_EMAIL") ||
  "admin.synthetic@eats-ria.invalid";
const customerPassword = Deno.env.get("TEST_CUSTOMER_PASSWORD") || "";
const adminPassword = Deno.env.get("TEST_ADMIN_PASSWORD") || "";
if (!customerPassword || !adminPassword) throw new Error("Test passwords are required.");

const authClient = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const productIds = [990001, 990002];
const createdOrders: Array<{ id: string; userId: string }> = [];
const createdReviews: Array<{ productId: number; userId: string }> = [];

const check = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};
const login = async (email: string, password: string) => {
  const result = await authClient.auth.signInWithPassword({ email, password });
  if (result.error || !result.data.session) throw result.error || new Error(`Login failed for ${email}`);
  return result.data.session.access_token;
};
const request = async (
  path: string,
  token: string,
  init: RequestInit = {},
) => {
  const headers = new Headers(init.headers);
  headers.set("apikey", anonKey);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${backendUrl}${path}`, { ...init, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `${init.method || "GET"} ${path} [${response.status}]: ${
        payload.error || "Request failed"
      }`,
    );
  }
  return payload;
};
const expectFailure = async (
  status: number,
  action: () => Promise<unknown>,
  message: string,
) => {
  try {
    await action();
  } catch (error) {
    check(String(error).includes(`[${status}]`), message);
    return;
  }
  throw new Error(message);
};
const checkoutPayload = (
  productId: number,
  paymentMethod: "COD/COP" | "GCash",
  proof = "",
) => {
  const deliveryCity = paymentMethod === "COD/COP" ? "Pateros" : "Taguig"
  return {
    checkoutRequestId: crypto.randomUUID(),
    customerName: "Synthetic Customer",
    contact: "09170000002",
    email: customerEmail,
    address: `100 Test Street, Test Barangay, ${deliveryCity}`,
    deliveryCity,
    preferredDate: "2030-02-01",
    preferredTime: "11:00",
    items: [{
      id: productId,
      quantity: 1,
      flavor: productId === 990001 ? "Synthetic Vanilla" : "Synthetic Chocolate",
      size: "6 inch",
      frosting: "Creamy Frosting",
      design: "Standard design",
    }],
    paymentMethod,
    paymentProofData: proof,
    proofName: proof ? "synthetic-api-proof.png" : "",
    fulfillment: "Delivery",
    courier: "EATS Ria Delivery",
    fulfillmentInfo: "Synthetic API test address",
    notes: "Synthetic API test",
  }
}
const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

const customerToken = await login(customerEmail, customerPassword);
const adminToken = await login(adminEmail, adminPassword);
await request("/admin/store", adminToken, {
  method: "PUT",
  body: JSON.stringify({
    business: {
      businessName: "EATS Ria Test",
      cod: true,
      paterosDelivery: true,
    },
  }),
});

try {
  const me = await request("/auth/me", customerToken);
  check(me.profile.email === customerEmail, "Customer login/profile contract failed.");
  await expectFailure(
    403,
    () => request("/admin/customers", customerToken),
    "Customer was not denied access to an admin route.",
  );

  const store = await request("/store", customerToken);
  check(
    productIds.every((id) => store.catalog.some((product: any) => product.id === id)),
    "Synthetic products were not returned.",
  );

  const cartItem = {
    ...store.catalog.find((product: any) => product.id === productIds[0]),
    quantity: 2,
    flavor: "Synthetic Vanilla",
    size: "6 inch",
    frosting: "Creamy Frosting",
    design: "Standard design",
  };
  await request("/account/cart", customerToken, {
    method: "PUT",
    body: JSON.stringify({ cart: [cartItem] }),
  });
  const account = await request("/account", customerToken);
  check(account.cart.length === 1 && account.cart[0].quantity === 2, "Cart persistence failed.");

  const outsidePateros = checkoutPayload(productIds[0], "COD/COP");
  outsidePateros.address = "100 Test Street, Test Barangay, Taguig";
  outsidePateros.deliveryCity = "Taguig";
  await expectFailure(
    400,
    () =>
      request("/orders", customerToken, {
        method: "POST",
        body: JSON.stringify(outsidePateros),
      }),
    "COD/COP was accepted for delivery outside Pateros.",
  );

  const cancellable = await request("/orders", customerToken, {
    method: "POST",
    body: JSON.stringify(checkoutPayload(productIds[0], "COD/COP")),
  });
  createdOrders.push({
    id: cancellable.order.id,
    userId: cancellable.order.userId,
  });
  const cancelled = await request(
    `/orders/${encodeURIComponent(cancellable.order.id)}/cancel`,
    customerToken,
    { method: "PATCH" },
  );
  check(cancelled.order.status === "CANCELLED", "Customer cancellation failed.");

  const paid = await request("/orders", customerToken, {
    method: "POST",
    body: JSON.stringify(checkoutPayload(productIds[1], "GCash", png)),
  });
  createdOrders.push({ id: paid.order.id, userId: paid.order.userId });
  check(paid.order.paymentProofPath, "Payment proof metadata was not returned.");
  await expectFailure(
    403,
    () =>
      request(
        `/admin/orders/${encodeURIComponent(paid.order.userId)}/${encodeURIComponent(paid.order.id)}/payment-proof`,
        customerToken,
      ),
    "Customer was not denied access to the admin proof route.",
  );

  check(
    paid.order.status === "PENDING PAYMENT VERIFICATION",
    "Online payment must remain pending admin verification.",
  );
  await expectFailure(
    409,
    () => request(
      `/admin/orders/${encodeURIComponent(paid.order.userId)}/${encodeURIComponent(paid.order.id)}`,
      adminToken,
      { method: "PATCH", body: JSON.stringify({ status: "ORDER CONFIRMED" }) },
    ),
    "Admin could bypass downpayment approval.",
  );
  const minimumDeposit = Math.ceil(paid.order.total * 10) / 100;
  await expectFailure(
    403,
    () => request(
      `/admin/orders/${encodeURIComponent(paid.order.userId)}/${encodeURIComponent(paid.order.id)}/confirm`,
      customerToken,
      { method: "POST", body: JSON.stringify({ verifiedDownpaymentAmount: minimumDeposit }) },
    ),
    "Customer was not denied admin confirmation.",
  );
  const approved = await request(
    `/admin/orders/${encodeURIComponent(paid.order.userId)}/${encodeURIComponent(paid.order.id)}/confirm`,
    adminToken,
    { method: "POST", body: JSON.stringify({ verifiedDownpaymentAmount: minimumDeposit }) },
  );
  check(
    approved.order.status === "ORDER CONFIRMED" &&
      approved.order.paymentStatus === "DOWNPAYMENT VERIFIED" &&
      approved.order.verifiedDownpayment >= minimumDeposit,
    "Admin downpayment approval failed.",
  );
  const completed = await request(
    `/admin/orders/${encodeURIComponent(paid.order.userId)}/${encodeURIComponent(paid.order.id)}`,
    adminToken,
    { method: "PATCH", body: JSON.stringify({ status: "COMPLETED" }) },
  );
  check(
    completed.order.status === "COMPLETED" &&
      completed.order.paymentStatus === "DOWNPAYMENT VERIFIED",
    "Admin order status update after approval failed.",
  );

  const proof = await request(
    `/admin/orders/${encodeURIComponent(paid.order.userId)}/${encodeURIComponent(paid.order.id)}/payment-proof`,
    adminToken,
  );
  check(proof.paymentProofUrl && proof.expiresIn === 300, "Signed proof URL contract failed.");
  const proofFetch = await fetch(proof.paymentProofUrl);
  check(proofFetch.ok, "Signed proof URL could not be opened.");

  const review = await request(
    `/reviews/${productIds[1]}`,
    customerToken,
    {
      method: "POST",
      body: JSON.stringify({
        orderId: paid.order.id,
        rating: 5,
        text: "Synthetic API review.",
      }),
    },
  );
  check(review.review.rating === 5, "Review creation failed.");
  createdReviews.push({
    productId: productIds[1],
    userId: (await authClient.auth.getUser(customerToken)).data.user?.id ?? "",
  });
  const publicReviews = await request(`/reviews/${productIds[1]}`, customerToken);
  check(
    publicReviews.reviews.some((entry: any) => entry.id === review.review.id),
    "Public review query failed.",
  );

  const adminOrders = await request("/orders", adminToken);
  check(
    createdOrders.every((order) =>
      adminOrders.orders.some((entry: any) => entry.id === order.id)
    ),
    "Admin order listing failed.",
  );

  console.log("All relational API tests passed.");
} finally {
  for (const review of createdReviews) {
    try {
      await request(
        `/admin/reviews/${review.productId}/${encodeURIComponent(review.userId)}`,
        adminToken,
        { method: "DELETE" },
      );
    } catch (error) {
      console.error(`Review cleanup required for product ${review.productId}:`, error);
    }
  }
  for (const order of createdOrders.reverse()) {
    try {
      await request(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}`,
        adminToken,
        { method: "DELETE" },
      );
    } catch (error) {
      console.error(`Cleanup required for ${order.id}:`, error);
    }
  }
}
