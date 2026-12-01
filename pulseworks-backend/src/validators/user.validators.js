import { z } from "zod";
import { ROLES } from "../models/constants.js";
import { text, personName, pagination, atLeastOneField } from "./common.js";

const email = z
  .string({ required_error: "Email is required", invalid_type_error: "Email must be text" })
  .trim()
  .toLowerCase()
  .max(254, "Email must be 254 characters or fewer")
  .email("Enter a valid email address");

// Passwords are NOT trimmed or stripped. bcrypt only reads the first 72 BYTES, so longer
// ones are rejected instead of being silently truncated.
const password = z
  .string({ required_error: "Password is required", invalid_type_error: "Password must be text" })
  .min(10, "Password must be at least 10 characters")
  .refine((p) => Buffer.byteLength(p) <= 72, "Password must be at most 72 bytes")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Password must contain a letter and a number");

const fields = {
  name: personName("Name", { min: 2, max: 40 }),
  email,
  jobTitle: text("Job title", { max: 60 }),
};

// SECURITY: `role` and `isActive` are intentionally NOT accepted from clients yet. With no
// authentication in place, letting a request set role would be a privilege-escalation hole.
// Add them (admin-only) together with the auth/RBAC middleware.
export const createUserSchema = z
  .object({
    name: fields.name,
    email: fields.email,
    password,
    jobTitle: fields.jobTitle.default(""),
  })
  .strict();

// Passwords are also not changeable here: a password change must prove the current password,
// which belongs to the auth endpoints.
export const updateUserSchema = z.object(fields).partial().strict().refine(...atLeastOneField);

export const listUsersQuery = z
  .object({
    ...pagination,
    q: text("q", { min: 1, max: 60 }).optional(),
    role: z.enum(ROLES).optional(),
    sort: z.enum(["createdAt", "-createdAt", "name", "-name", "email", "-email"]).default("-createdAt"),
  })
  .strict();
