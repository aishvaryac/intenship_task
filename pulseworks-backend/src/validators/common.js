import { z } from "zod";
import { stripText } from "../middleware/sanitize.js";

/** Sanitised text field: strips tags / control chars, trims, then checks length. */
export const text = (label, { min = 0, max, multiline = false } = {}) =>
  z
    .string({ required_error: `${label} is required`, invalid_type_error: `${label} must be text` })
    .transform((s) => stripText(s, { multiline }))
    .pipe(
      z
        .string()
        .min(min, min === 1 ? `${label} is required` : `${label} must be at least ${min} characters`)
        .max(max, `${label} must be ${max} characters or fewer`)
    );

export const personName = (label, { min, max }) =>
  text(label, { min, max }).pipe(z.string().regex(/^[\p{L}\s.'-]+$/u, `${label} may only contain letters, spaces, . ' -`));

export const objectId = (label = "id") =>
  z.string({ invalid_type_error: `${label} must be text` }).regex(/^[0-9a-fA-F]{24}$/, `Invalid ${label}`);

export const idParams = z.object({ id: objectId() }).strict();

export const pagination = {
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const atLeastOneField = [
  (o) => Object.keys(o).length > 0,
  { message: "Provide at least one field to update" },
];
