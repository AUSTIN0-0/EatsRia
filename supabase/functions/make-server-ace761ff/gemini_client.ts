export type GeminiFailure =
  | "not_configured"
  | "invalid_model"
  | "rejected"
  | "model_not_found"
  | "quota"
  | "http_error"
  | "empty_response"
  | "unavailable";

export type GeminiTextResult =
  | { answer: string }
  | { failure: GeminiFailure; status?: number };

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

export async function generateGeminiText(
  systemInstruction: string,
  prompt: string,
  options: { temperature?: number; maxOutputTokens?: number } = {},
): Promise<GeminiTextResult> {
  const apiKey = String(Deno.env.get("GEMINI_API_KEY") || "").trim();
  const model = String(Deno.env.get("GEMINI_MODEL") || "gemini-3.1-flash-lite").trim();
  if (!apiKey) return { failure: "not_configured" };
  if (!/^[a-zA-Z0-9._-]{1,100}$/.test(model)) return { failure: "invalid_model" };

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction.slice(0, 4000) }] },
          contents: [{ role: "user", parts: [{ text: prompt.slice(0, 20000) }] }],
          generationConfig: {
            temperature: options.temperature ?? 0.2,
            maxOutputTokens: options.maxOutputTokens ?? 512,
          },
        }),
        signal: AbortSignal.timeout(30000),
      },
    );
  } catch {
    console.error("Gemini text generation request failed.");
    return { failure: "unavailable" };
  }

  if (!response.ok) {
    console.error(`Gemini request returned HTTP ${response.status}.`);
    if (response.status === 401 || response.status === 403 || response.status === 400) {
      return { failure: "rejected", status: response.status };
    }
    if (response.status === 404) return { failure: "model_not_found", status: 404 };
    if (response.status === 429) return { failure: "quota", status: 429 };
    return { failure: "http_error", status: response.status };
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    return { failure: "empty_response" };
  }
  const responseRecord = asRecord(result);
  const candidates = responseRecord && Array.isArray(responseRecord.candidates)
    ? responseRecord.candidates
    : [];
  const firstCandidate = asRecord(candidates[0]);
  const content = asRecord(firstCandidate?.content);
  const parts = content && Array.isArray(content.parts) ? content.parts : [];
  const answer = parts
    .map((part) => asRecord(part)?.text)
    .filter((text): text is string => typeof text === "string")
    .join("")
    .trim();

  return answer ? { answer } : { failure: "empty_response" };
}
