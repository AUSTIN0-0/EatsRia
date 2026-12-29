import { generateGeminiText, type GeminiFailure } from "./gemini_client.ts";

type AnalyticsInsightResult = {
  status: 200 | 503;
  payload: { answer: string } | { error: string };
};

type JsonRecord = Record<string, unknown>;

const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const phonePattern = /\+?\d[\d\s().-]{8,}\d/g;
const orderReferencePattern =
  /\b(?:order|receipt|transaction)\s+(?:id|no\.?|number)\s*[:#-]?\s*[A-Z0-9-]{4,}\b|\b(?:ORD|TXN|RCPT)[-_#]?[A-Z0-9-]{4,}\b/gi;
const aggregateNumberFields = [
  "totalSales",
  "totalOrders",
  "completedOrders",
  "pendingOrders",
  "cancelledOrders",
  "customerCount",
  "averageOrderValue",
] as const;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  return value
    .trim()
    .replace(emailPattern, "[redacted email]")
    .replace(phonePattern, "[redacted phone]")
    .replace(orderReferencePattern, "[redacted order reference]")
    .slice(0, maxLength);
}

function cleanNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}

function cleanNamedAggregate(
  value: unknown,
  nameField: "name" | "category",
): JsonRecord | null {
  const record = asRecord(value);
  if (!record) return null;
  const name = cleanText(record[nameField], 80);
  const quantity = cleanNumber(record.quantity);
  const sales = cleanNumber(record.sales);
  if (name === null || quantity === null || sales === null) return null;
  return { [nameField]: name, quantity, sales };
}

function sanitizeAnalytics(value: unknown): JsonRecord {
  const source = asRecord(value);
  if (!source) return {};
  const result: JsonRecord = {};

  const range = cleanText(source.range, 32);
  if (range) result.range = range;
  for (const field of aggregateNumberFields) {
    const number = cleanNumber(source[field]);
    if (number !== null) result[field] = number;
  }

  const bestProduct = cleanNamedAggregate(source.bestProduct, "name");
  if (bestProduct) result.bestProduct = bestProduct;

  if (Array.isArray(source.salesTrend)) {
    result.salesTrend = source.salesTrend.slice(0, 31).flatMap((value) => {
      const record = asRecord(value);
      const label = cleanText(record?.label, 24);
      const total = cleanNumber(record?.total);
      return label !== null && total !== null ? [{ label, total }] : [];
    });
  }

  if (Array.isArray(source.productSales)) {
    result.productSales = source.productSales.slice(0, 10).flatMap((value) => {
      const product = cleanNamedAggregate(value, "name");
      return product ? [product] : [];
    });
  }

  if (Array.isArray(source.categorySales)) {
    result.categorySales = source.categorySales.slice(0, 8).flatMap((value) => {
      const category = cleanNamedAggregate(value, "category");
      return category ? [category] : [];
    });
  }

  if (Array.isArray(source.statusDistribution)) {
    const allowedStatuses = new Set(["completed", "pending", "cancelled"]);
    result.statusDistribution = source.statusDistribution.slice(0, 3).flatMap((value) => {
      if (!Array.isArray(value) || value.length < 2) return [];
      const label = cleanText(value[0], 24);
      const count = cleanNumber(value[1]);
      return label && count !== null && allowedStatuses.has(label.toLowerCase())
        ? [[label, count]]
        : [];
    });
  }

  if (Array.isArray(source.paymentDistribution)) {
    result.paymentDistribution = source.paymentDistribution.slice(0, 8).flatMap((value) => {
      const record = asRecord(value);
      const method = cleanText(record?.method, 40);
      const count = cleanNumber(record?.count);
      return method !== null && count !== null ? [{ method, count }] : [];
    });
  }

  return result;
}

function analyticsError(failure: GeminiFailure, status?: number): string {
  if (failure === "not_configured") {
    return "Gemini is not configured. Set GEMINI_API_KEY as an Edge Function secret.";
  }
  if (failure === "invalid_model") return "GEMINI_MODEL contains an invalid model name.";
  if (failure === "rejected") {
    return "Gemini rejected the request. Check GEMINI_API_KEY, model access, and request settings.";
  }
  if (failure === "model_not_found") {
    return "Gemini model not found. Check the configured GEMINI_MODEL.";
  }
  if (failure === "quota") {
    return "Gemini free-tier quota or rate limit reached. Try again later.";
  }
  if (failure === "http_error") {
    return `Gemini returned HTTP ${status}. Check the service and quota.`;
  }
  if (failure === "empty_response") return "Gemini returned no insight. Please try again.";
  return "Gemini is unavailable. Charts and database analytics remain available.";
}

export async function generateAnalyticsInsight(
  questionValue: unknown,
  analyticsValue: unknown,
): Promise<AnalyticsInsightResult> {
  const question = cleanText(questionValue, 500) || "Summarize the dashboard.";
  const analytics = sanitizeAnalytics(analyticsValue);
  const prompt =
    "Use only the sanitized aggregate analytics JSON. Do not invent figures or infer " +
    "individual customer behavior. If asked for personal, customer-level, or order-level " +
    "details, explain that only aggregate data is available. Keep the answer concise and actionable.\n\n" +
    `Question: ${question}\n\n` +
    `Aggregate analytics JSON: ${JSON.stringify(analytics).slice(0, 12000)}`;

  const result = await generateGeminiText(
    "You are a business analytics assistant for EATS Ria. Analyze aggregate sales, " +
      "product, category, order-status, and payment metrics only.",
    prompt,
    { temperature: 0.2, maxOutputTokens: 512 },
  );
  return "failure" in result
    ? { status: 503, payload: { error: analyticsError(result.failure, result.status) } }
    : { status: 200, payload: { answer: result.answer } };
}
