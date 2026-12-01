import { z } from "zod";
import { PRIORITIES } from "./taskSchema.js";

export const settingsSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(40, "Name must be 40 characters or fewer")
    .regex(/^[\p{L}\s.'-]+$/u, "Name may only contain letters, spaces, . ' -"),
  defaultPriority: z.enum(PRIORITIES),
  compactCards: z.boolean(),
  importLimit: z.coerce
    .number({ invalid_type_error: "Enter a number" })
    .int("Whole numbers only")
    .min(1, "Minimum 1")
    .max(20, "Maximum 20"),
});

export const defaultSettings = {
  displayName: "PulseWorks User",
  defaultPriority: "medium",
  compactCards: false,
  importLimit: 8,
};
