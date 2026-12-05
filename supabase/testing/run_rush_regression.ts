// EATS RIA / CAKECRAFT: Testing-only focused Rush API regression.
// Creates two clearly marked synthetic orders on the isolated Testing project;
// attempts admin cleanup of both in finally. Never run against LIVE.
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";

const TEST_REF = "huwngpgwxjubcyzgeyou";
const PROD_REF = "thiihfetzbhpscpxemlu";
const fn = "make-server-ace761ff";
const required = [
  "TEST_SUPABASE_URL", "TEST_SUPABASE_ANON_KEY", "TEST_BACKEND_URL",
  "EXPECTED_TEST_PROJECT_REF", "TEST_CUSTOMER_PASSWORD", "TEST_ADMIN_PASSWORD",
];
const missing = required.filter((key) => !Deno.env.get(key));
if (missing.length) throw new Error(`STOP: Missing environment variables: ${missing.join(", ")}. No tests ran.`);

const supabaseUrl = Deno.env.get("TEST_SUPABASE_URL")!;
const anonKey = Deno.env.get("TEST_SUPABASE_ANON_KEY")!;
const backendUrl = Deno.env.get("TEST_BACKEND_URL")!;
const expectedRef = Deno.env.get("EXPECTED_TEST_PROJECT_REF")!;
const productionURL = `https://${PROD_REF}.supabase.co`;
const expectedURL = `https://${TEST_REF}.supabase.co`;
const expectedBackend = `${expectedURL}/functions/v1/${fn}`;
let parsedUrl: URL;
let parsedBackend: URL;
try {
  parsedUrl = new URL(supabaseUrl);
  parsedBackend = new URL(backendUrl);
} catch {
  throw new Error("STOP: Invalid Testing URL environment variable. No tests ran.");
}
if (
  expectedRef !== TEST_REF ||
  parsedUrl.origin !== expectedURL || parsedUrl.pathname !== "/" ||
  parsedUrl.search || parsedUrl.hash ||
  parsedBackend.origin !== expectedURL ||
  parsedBackend.pathname.replace(/\/$/, "") !== `/functions/v1/${fn}` ||
  parsedBackend.search || parsedBackend.hash ||
  supabaseUrl.startsWith(productionURL) || backendUrl.startsWith(productionURL)
) {
  throw new Error("STOP: Testing-only URL/project guard FAILED. No tests ran.");
}

const customerEmail = Deno.env.get("TEST_CUSTOMER_EMAIL") || "customer.synthetic@eats-ria.invalid";
const adminEmail = Deno.env.get("TEST_ADMIN_EMAIL") || "admin.synthetic@eats-ria.invalid";
const customerPassword = Deno.env.get("TEST_CUSTOMER_PASSWORD")!;
const adminPassword = Deno.env.get("TEST_ADMIN_PASSWORD")!;
if (customerEmail.toLowerCase() === adminEmail.toLowerCase()) {
  throw new Error("STOP: Customer and admin test accounts must differ.");
}

const authClient = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
function assert(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}
async function login(email: string, password: string) {
  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(`STOP: Testing login failed for ${email}.`);
  return data.session.access_token;
}
type Result = { status: number; body: any };
async function request(path: string, token: string, method = "GET", body?: unknown): Promise<Result> {
  const res = await fetch(`${expectedBackend}${path}`, {
    method,
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
function expectOK(result: Result, what: string): any {
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`${what} failed: HTTP ${result.status} — ${String(result.body?.error || "unknown response")}`);
  }
  return result.body;
}
const toManilaDate = (daysAhead: number) =>
  new Date(Date.now() + 8 * 60 * 60 * 1000 + daysAhead * 86400000)
    .toISOString().slice(0, 10);
const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const created: Array<{ id: string; userId: string }> = [];
let adminToken = "";
let overallPass = false;
let cleanupFailed = false;

console.log(`TARGET CHECK: ${TEST_REF} — ${fn}; no LIVE operations.`);
const customerToken = await login(customerEmail, customerPassword);
adminToken = await login(adminEmail, adminPassword);

try {
  const store = expectOK(await request("/store", customerToken), "Product lookup");
  const product = store.catalog?.find((row: any) => Number(row.id) === 990002);
  assert(product, "STOP: Synthetic test product 990002 not found. No orders created.");
  const payload = (orderType: "REGULAR" | "RUSH", preferredDate: string) => ({
    checkoutRequestId: crypto.randomUUID(),
    customerName: "Synthetic Rush Regression Customer",
    contact: "09170000002",
    email: customerEmail,
    address: "100 Test Street, Test Barangay, Taguig",
    preferredDate,
    preferredTime: "11:00",
    orderType,
    items: [{
      id: 990002,
      quantity: 1,
      flavor: "Synthetic Chocolate",
      size: "6 inch",
      frosting: "Creamy Frosting",
      design: "Standard design",
    }],
    paymentMethod: "GCash",
    paymentProofData: png,
    proofName: "synthetic-rush-regression.png",
    fulfillment: "Personal Pickup",
    courier: "Not applicable",
    fulfillmentInfo: "Synthetic testing pickup — no actual fulfillment",
    notes: "AUTOMATED TEST ONLY — CLEAN UP AFTER TEST",
  });

  const invalid = await request("/orders", customerToken, "POST", payload("RUSH", toManilaDate(2)));
  assert(invalid.status === 400 && String(invalid.body.error || "").includes("advance booking"),
    `RUSH 2-day rejection failed: HTTP ${invalid.status}, ${String(invalid.body.error || "")}`);
  console.log("PASS: 2-day RUSH request rejected by backend (HTTP 400).");

  async function createTracked(orderType: "REGULAR" | "RUSH") {
    const result = await request("/orders", customerToken, "POST", payload(orderType, toManilaDate(10)));
    const order = expectOK(result, `${orderType} synthetic order creation`).order;
    assert(order?.id && order?.userId, `STOP: ${orderType} order created without trackable ID/userId; check Testing database for synthetic orders.`);
    created.push({ id: String(order.id), userId: String(order.userId) });
    return order;
  }
  const regular = await createTracked("REGULAR");
  const rush = await createTracked("RUSH");
  const regularTotal = Number(regular.total);
  const rushTotal = Number(rush.total);
  assert(regular.orderType === "REGULAR" && Number(regular.rushFee) === 0, "REGULAR order type / fee incorrect.");
  assert(rush.orderType === "RUSH" && Number(rush.rushFee) === 500, "RUSH order type / ₱500 fee incorrect.");
  assert(Number.isFinite(regularTotal) && regularTotal > 0 && Math.abs(rushTotal - regularTotal - 500) < 0.001,
    `Wrong server-calculated Rush total: regular=${regularTotal}, rush=${rushTotal}.`);
  const expectedDownpayment = Math.ceil(rushTotal * 10) / 100;
  assert(Math.abs(Number(rush.requiredDownpayment) - expectedDownpayment) < 0.001,
    `Wrong Rush 10% downpayment: actual=${rush.requiredDownpayment}; expected=${expectedDownpayment}.`);
  console.log(`PASS: Server-calculated REGULAR ₱${regularTotal.toFixed(2)}; RUSH ₱${rushTotal.toFixed(2)} (+₱500).`);
  console.log(`PASS: Rush required 10% downpayment ₱${expectedDownpayment.toFixed(2)}.`);

  const listed = expectOK(await request("/orders", customerToken), "Stored orders check");
  const persisted = listed.orders?.find((entry: any) => entry.id === rush.id);
  assert(persisted && persisted.orderType === "RUSH" && Number(persisted.rushFee) === 500 &&
    Math.abs(Number(persisted.total) - rushTotal) < 0.001,
    "Rush order was not persisted with expected type, fee, and total.");
  console.log("PASS: Rush order fields persisted and retrievable in Testing API.");
  overallPass = true;
} finally {
  for (const order of [...created].reverse()) {
    try {
      const result = await request(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}`,
        adminToken,
        "DELETE",
      );
      if (result.status < 200 || result.status >= 300) {
        cleanupFailed = true;
        console.error(`CLEANUP FAILED: synthetic order ${order.id}, HTTP ${result.status}. Manual cleanup needed in TESTING ONLY.`);
      } else {
        console.log(`CLEANUP PASS: synthetic order ${order.id} deleted.`);
      }
    } catch {
      cleanupFailed = true;
      console.error(`CLEANUP FAILED: synthetic order ${order.id}. Manual cleanup needed in TESTING ONLY.`);
    }
  }
}
if (cleanupFailed) throw new Error("STOP: One or more synthetic orders require manual Testing cleanup.");
if (overallPass) console.log("RUSH REGRESSION PASS: All checks passed, synthetic orders deleted.");
