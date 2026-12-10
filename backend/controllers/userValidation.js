const { z } = require("zod");

const createUserValidation = z.object({
    name: z.string().trim().min(2).max(60),

    email: z.string().trim().email().max(254).transform(v => v.toLowerCase()),

    password: z.string().min(8).max(72),

    role: z.enum(["admin", "manager", "employee"]).optional(),

    department: z.string().trim().max(60).optional()
}).strict();

const updateUserValidation = z.object({
    name: z.string().trim().min(2).max(60).optional(),

    email: z.string().trim().email().max(254)
        .transform(v => v.toLowerCase()).optional(),

    role: z.enum(["admin", "manager", "employee"]).optional(),

    department: z.string().trim().max(60).optional()
}).strict().refine(data => Object.keys(data).length > 0, {
    message: "At least one field is required"
});

module.exports = {
    createUserValidation,
    updateUserValidation
};