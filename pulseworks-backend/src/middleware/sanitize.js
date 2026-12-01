// Input sanitisation. Dependency-free so it can be unit-tested in isolation.
//
//  sanitizeRequest  - strips NoSQL-operator keys ("$where", "a.b") and prototype-pollution
//                     keys from body / query / params, in place. Runs on EVERY request,
//                     before validation.
//  stripText        - removes control characters and HTML tags from a string. Used by the
//                     Zod validators so only clean text reaches the database.
import { ApiError } from "../utils/ApiError.js";

const MAX_DEPTH = 8;
const BANNED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g; // keeps \t \n \r
const HTML_TAG = /<\/?[a-z!?][^>]*>?/gi;

const isBadKey = (k) => k.startsWith("$") || k.includes(".") || BANNED_KEYS.has(k);

function clean(value, depth) {
  if (depth > MAX_DEPTH) throw ApiError.badRequest("Request data is nested too deeply");
  if (Array.isArray(value)) {
    value.forEach((v, i) => {
      value[i] = clean(v, depth + 1);
    });
    return value;
  }
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (isBadKey(key)) {
        delete value[key];
      } else {
        value[key] = clean(value[key], depth + 1);
      }
    }
    return value;
  }
  if (typeof value === "string") return value.replace(/\u0000/g, "");
  return value;
}

/** Sanitises an arbitrary value in place and returns it. */
export const sanitizeValue = (value) => clean(value, 0);

export function sanitizeRequest(req, _res, next) {
  try {
    for (const part of ["body", "query", "params"]) {
      if (req[part]) clean(req[part], 0);
    }
    next();
  } catch (err) {
    next(err);
  }
}

/** Removes control chars and HTML tags, then trims. `multiline` keeps line breaks. */
export function stripText(input, { multiline = false } = {}) {
  let s = String(input).normalize("NFC").replace(CONTROL_CHARS, "");
  // Repeat so nested tricks like "<<b>script>" cannot survive a single pass.
  for (let prev; prev !== s; ) {
    prev = s;
    s = s.replace(HTML_TAG, "");
  }
  if (!multiline) s = s.replace(/[\r\n\t]+/g, " ");
  return s.trim();
}

/** Escapes a string for safe use inside new RegExp(). */
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
