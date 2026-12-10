const { z } = require("zod");

const taskValidation = z.object({
    title: z.string().trim().min(3).max(80),
    description: z.string().trim().max(500).optional().default(""),
    assignee: z.string().trim().min(2).max(60)
        .regex(/^[\p{L}][\p{L}\s.'-]*$/u),
    priority: z.enum(["low", "medium", "high", "urgent"]),
    status: z.enum(["todo", "in_progress", "review", "done"]),
    dueDate: z.string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .refine(value => {
            const date = new Date(`${value}T00:00:00Z`);
            return !Number.isNaN(date.getTime()) &&
                date.toISOString().slice(0, 10) === value;
        }),
    tags: z.array(z.string().trim().toLowerCase().min(1).max(20))
        .max(5).optional().default([])
}).strict();

module.exports = taskValidation;