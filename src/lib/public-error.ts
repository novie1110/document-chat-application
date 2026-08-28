import { GOOGLE_CHAT_MODEL } from "@/lib/constants";

export function formatClientError(error: unknown, fallback: string) {
  const unwrapped = extractNestedError(collectErrorText(error));
  const mapped = publicErrorMessage(unwrapped || error, fallback);
  return extractNestedError(mapped) || fallback;
}

export function publicErrorMessage(error: unknown, fallback: string) {
  const combined = collectErrorText(error).toLowerCase();
  const quota = parseGeminiQuota(error);

  if (
    combined.includes("location is not supported") ||
    combined.includes("unsupported_country") ||
    combined.includes("territory not supported") ||
    combined.includes("failed_precondition")
  ) {
    return "Google blocked this location. Gemini works on a US Vercel deploy.";
  }

  if (
    combined.includes("google_generative_ai_api_key") ||
    combined.includes("api_key_invalid") ||
    combined.includes("api key not valid") ||
    (combined.includes("api_key") && combined.includes("google")) ||
    (combined.includes("gemini") && combined.includes("api key"))
  ) {
    return "Gemini is not configured. Add a Google AI Studio key, then restart or redeploy.";
  }

  if (combined.includes("extractable")) {
    return "No extractable text was found. Scanned PDFs without a text layer are not supported.";
  }

  if (
    combined.includes("fetch failed") ||
    combined.includes("connecting to database") ||
    combined.includes("failed query") ||
    combined.includes("connect_timeout") ||
    combined.includes("econnreset") ||
    combined.includes("etimedout")
  ) {
    return "Could not reach the database just then. Retry. If it keeps failing, pause the VPN and try again.";
  }

  if (
    combined.includes("model_not_found") ||
    combined.includes("does not exist") ||
    combined.includes("do not have access")
  ) {
    return "This Gemini model is not available on the current key. Retry after the server reloads.";
  }

  if (quota) {
    return geminiQuotaClientMessage(quota);
  }

  if (combined.includes("request too large")) {
    return "Google Gemini rejected the request as too large. Try a shorter question. This is Google's limit, not an app bug.";
  }

  if (
    combined.includes("timeout") ||
    combined.includes("econnreset") ||
    combined.includes("network")
  ) {
    return "The chat model timed out. Click Retry. If it keeps failing, pause the VPN and try again.";
  }

  const unwrapped = extractNestedError(collectErrorText(error));
  if (unwrapped && unwrapped.length > 0 && unwrapped.length < 220 && !looksLikeJson(unwrapped)) {
    return unwrapped;
  }

  return fallback;
}

/** One line for Vercel / server logs so quota is not mistaken for an app crash. */
export function formatGoogleLog(error: unknown): string {
  const quota = parseGeminiQuota(error);
  if (quota) {
    return [
      "[gemini] Google API quota exceeded — not an application error.",
      quota.model ? `googleModel=${quota.model}` : null,
      `configuredModel=${GOOGLE_CHAT_MODEL}`,
      quota.limit ? `limit=${quota.limit}` : null,
      quota.metric ? `metric=${quota.metric}` : null,
      quota.retrySeconds != null ? `retryIn=${quota.retrySeconds}s` : null,
    ]
      .filter(Boolean)
      .join(" ");
  }

  return `[gemini] ${publicErrorMessage(error, "Google Gemini request failed.")}`;
}

type GeminiQuotaDetails = {
  metric: string | null;
  limit: string | null;
  model: string | null;
  retrySeconds: number | null;
};

function parseGeminiQuota(error: unknown): GeminiQuotaDetails | null {
  const text = collectErrorText(error);
  const lower = text.toLowerCase();
  const isQuota =
    lower.includes("quota") ||
    lower.includes("rate_limit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("free_tier") ||
    lower.includes("tokens per minute") ||
    /\btpm\b/.test(lower);

  if (!isQuota) return null;

  const retryRaw = text.match(/retry in\s*([\d.]+)\s*s/i)?.[1];
  const retrySeconds = retryRaw
    ? Math.max(1, Math.round(Number(retryRaw)))
    : null;

  return {
    metric: text.match(/metric:\s*([a-z0-9._/]+)/i)?.[1] ?? null,
    limit: text.match(/limit:\s*(\d+)/i)?.[1] ?? null,
    model: text.match(/model:\s*([a-z0-9._-]+)/i)?.[1] ?? null,
    retrySeconds: Number.isFinite(retrySeconds) ? retrySeconds : null,
  };
}

function geminiQuotaClientMessage(details: GeminiQuotaDetails): string {
  const wait =
    details.retrySeconds != null
      ? `Wait about ${details.retrySeconds} seconds`
      : "Wait about a minute";
  const facts = [
    details.model ? `model ${details.model}` : null,
    details.limit ? `limit ${details.limit}` : null,
    details.metric?.includes("free_tier") ? "free tier" : null,
  ]
    .filter(Boolean)
    .join(", ");
  const factBit = facts ? ` (${facts})` : "";

  return `Google Gemini refused this request: quota exceeded${factBit}. This is Google's API limit, not a bug in the app. ${wait}, then Retry. Or replace the Google AI Studio API key with one from a different project.`;
}

export function unwrapErrorText(error: unknown) {
  return extractNestedError(collectErrorText(error));
}

function looksLikeJson(value: string) {
  const trimmed = value.trim();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function extractNestedError(raw: string) {
  let current = raw.replace(/\s+/g, " ").trim();
  if (!current) return "";

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const start = current.indexOf("{");
    const end = current.lastIndexOf("}");
    if (start === -1 || end <= start) break;

    try {
      const parsed = JSON.parse(current.slice(start, end + 1)) as {
        error?: unknown;
        message?: unknown;
      };
      const next = nestedMessage(parsed);
      if (!next || next === current) break;
      current = next;
      continue;
    } catch {
      break;
    }
  }

  return current;
}

function nestedMessage(parsed: { error?: unknown; message?: unknown }) {
  if (typeof parsed.error === "string" && parsed.error.trim()) {
    return parsed.error.trim();
  }

  if (parsed.error && typeof parsed.error === "object") {
    const inner = parsed.error as { message?: unknown };
    if (typeof inner.message === "string" && inner.message.trim()) {
      return inner.message.trim();
    }
  }

  if (typeof parsed.message === "string" && parsed.message.trim()) {
    return parsed.message.trim();
  }

  return "";
}

function collectErrorText(error: unknown, depth = 0): string {
  if (depth > 4 || error == null) return "";
  const parts: string[] = [];

  if (typeof error === "string") {
    parts.push(error);
  } else if (error instanceof Error) {
    parts.push(error.message);
  }

  if (typeof error === "object" && error !== null) {
    const record = error as Record<string, unknown>;
    if (typeof record.errorText === "string") parts.push(record.errorText);
    if (typeof record.responseBody === "string") parts.push(record.responseBody);
    if (record.data) parts.push(JSON.stringify(record.data));
    if (record.lastError) parts.push(collectErrorText(record.lastError, depth + 1));
    if (record.cause) parts.push(collectErrorText(record.cause, depth + 1));
    if (Array.isArray(record.errors)) {
      for (const nested of record.errors) {
        parts.push(collectErrorText(nested, depth + 1));
      }
    }
  }

  return parts.join(" ");
}
