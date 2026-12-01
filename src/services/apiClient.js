// Hardened GET-JSON client for consuming EXTERNAL APIs from the browser.
//
// Safety measures:
//  1. URL validation  - https only (http allowed for localhost in development), no
//                       embedded credentials, hostname must be in the allowlist.
//  2. No ambient auth - credentials: "omit" and referrerPolicy: "no-referrer", so
//                       cookies / tokens / page URL are never leaked to third parties.
//  3. Timeout + abort - every request has a deadline and honours a caller AbortSignal.
//  4. Bounded retries - only idempotent GETs, only on network errors / 429 / 5xx,
//                       exponential backoff with jitter, never on 4xx or validation errors.
//  5. Response checks - JSON content-type, max body size, safe JSON.parse.
//  6. Schema validation - the payload is parsed with Zod; untrusted data never reaches
//                       the UI unvalidated.
//  7. Friendly errors - a typed ApiError with a user-safe message (no stack/URL leaks).
//  8. Short TTL cache - avoids hammering the third party on repeated clicks.
import { env } from "../config/env.js";

const MAX_BYTES = 1_000_000; // 1 MB
const CACHE_TTL_MS = 60_000;
const cache = new Map();

export class ApiError extends Error {
  constructor(message, { code = "unknown", status = null, retryable = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code; // blocked_url | timeout | network | http | bad_content | too_large | invalid_response | aborted
    this.status = status;
    this.retryable = retryable;
  }
}

/** Throws ApiError("blocked_url") unless the URL is safe to call. Returns the parsed URL. */
export function assertSafeUrl(input, { allowedHosts = env.externalApi.allowedHosts } = {}) {
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new ApiError("The API address is not a valid URL.", { code: "blocked_url" });
  }
  const localDev =
    env.appEnv === "development" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (url.protocol !== "https:" && !(localDev && url.protocol === "http:")) {
    throw new ApiError("Only secure (https) API addresses are allowed.", { code: "blocked_url" });
  }
  if (url.username || url.password) {
    throw new ApiError("API addresses must not contain credentials.", { code: "blocked_url" });
  }
  if (!allowedHosts.includes(url.hostname.toLowerCase())) {
    throw new ApiError(`The host "${url.hostname}" is not on the allowed list.`, { code: "blocked_url" });
  }
  return url;
}

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new ApiError("Request cancelled.", { code: "aborted" }));
      },
      { once: true }
    );
  });

<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
const tooLarge = () => new ApiError("The response was too large.", { code: "too_large" });

// Reads the body while counting BYTES, and aborts as soon as the limit is crossed, so a
// server that omits Content-Length (or lies about it) cannot make the browser buffer
// an unbounded response.
async function readLimitedText(res) {
  const declared = Number(res.headers.get("content-length"));
  if (declared && declared > MAX_BYTES) throw tooLarge();

  if (!res.body?.getReader) {
    // Very old runtimes: fall back to a post-hoc check.
    const text = await res.text();
    if (new TextEncoder().encode(text).length > MAX_BYTES) throw tooLarge();
    return text;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let received = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > MAX_BYTES) {
      await reader.cancel().catch(() => {});
      throw tooLarge();
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
<<<<<<< HEAD
=======
=======
async function readLimitedText(res) {
  const declared = Number(res.headers.get("content-length"));
  if (declared && declared > MAX_BYTES) {
    throw new ApiError("The response was too large.", { code: "too_large" });
  }
  const text = await res.text();
  if (text.length > MAX_BYTES) {
    throw new ApiError("The response was too large.", { code: "too_large" });
  }
  return text;
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
}

async function attempt(url, { signal, timeoutMs }) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    let res;
    try {
      res = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error", // a redirect could escape the allowlist
        cache: "no-store",
        signal: controller.signal,
      });
    } catch (err) {
      if (signal?.aborted) throw new ApiError("Request cancelled.", { code: "aborted" });
      if (timedOut) {
        throw new ApiError("The server took too long to respond.", { code: "timeout", retryable: true });
      }
      throw new ApiError("Could not reach the server. Check your connection.", {
        code: "network",
        retryable: true,
      });
    }

    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      throw new ApiError(`The server responded with an error (${res.status}).`, {
        code: "http",
        status: res.status,
        retryable,
      });
    }
    const type = res.headers.get("content-type") || "";
    if (!type.toLowerCase().includes("json")) {
      throw new ApiError("The server returned an unexpected content type.", { code: "bad_content" });
    }
<<<<<<< HEAD
=======
<<<<<<< HEAD
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
    let text;
    try {
      text = await readLimitedText(res);
    } catch (err) {
      if (err instanceof ApiError) throw err;
      // The request was aborted / timed out / dropped while the body was streaming.
      if (signal?.aborted) throw new ApiError("Request cancelled.", { code: "aborted" });
      if (timedOut) {
        throw new ApiError("The server took too long to respond.", { code: "timeout", retryable: true });
      }
      throw new ApiError("The connection was interrupted.", { code: "network", retryable: true });
    }
<<<<<<< HEAD
=======
=======
    const text = await readLimitedText(res);
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError("The server returned malformed data.", { code: "bad_content" });
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * GET a URL and return Zod-validated JSON.
 * @param {string} rawUrl
 * @param {{schema: import("zod").ZodTypeAny, signal?: AbortSignal, timeoutMs?: number,
 *          retries?: number, useCache?: boolean}} opts
 */
export async function safeGetJson(rawUrl, opts) {
  const {
    schema,
    signal,
    timeoutMs = env.externalApi.timeoutMs,
    retries = 2,
    useCache = true,
  } = opts;
  const url = assertSafeUrl(rawUrl).toString();

  if (useCache) {
    const hit = cache.get(url);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;
  }

  let lastError;
  for (let i = 0; i <= retries; i++) {
    if (signal?.aborted) throw new ApiError("Request cancelled.", { code: "aborted" });
    try {
      const json = await attempt(url, { signal, timeoutMs });
      const result = schema.safeParse(json);
      if (!result.success) {
        throw new ApiError("The server returned data in an unexpected format.", {
          code: "invalid_response",
        });
      }
      if (useCache) cache.set(url, { at: Date.now(), data: result.data });
      return result.data;
    } catch (err) {
      lastError = err instanceof ApiError ? err : new ApiError("Unexpected error.", { code: "unknown" });
      if (!lastError.retryable || i === retries) break;
      await sleep(400 * 2 ** i + Math.random() * 200, signal);
    }
  }
  throw lastError;
}

export const clearApiCache = () => cache.clear();
