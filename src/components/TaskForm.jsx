import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { taskSchema, taskFormDefaults, PRIORITIES, STATUSES } from "../schemas/taskSchema.js";
<<<<<<< HEAD
import { todayISO } from "../lib/dates.js";
=======
<<<<<<< HEAD
import { todayISO } from "../lib/dates.js";
=======
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2

function Field({ label, error, children, hint }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint && !error && <small className="field__hint">{hint}</small>}
      {error && <small className="field__error" role="alert">{error.message}</small>}
    </label>
  );
}

export default function TaskForm({ onSubmit, onCancel, defaultPriority }) {
  const defaults = defaultPriority ? { ...taskFormDefaults, priority: defaultPriority } : taskFormDefaults;
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: defaults,
    mode: "onTouched", // validate on blur, then on every change
  });

  const descLength = watch("description")?.length ?? 0;

  const submit = async (data) => {
    // `data` is the Zod OUTPUT: trimmed strings and tags as string[]
    await onSubmit(data);
    reset(defaults);
  };

<<<<<<< HEAD
  const today = todayISO();
=======
<<<<<<< HEAD
  const today = todayISO();
=======
  const today = new Date().toISOString().slice(0, 10);
>>>>>>> 7bd719004e245725aa4bbc4199b6e91fbab56221
>>>>>>> c47381f9020c06bf4acc2fe0f4fccc16a2a032a2

  return (
    <form className="task-form" onSubmit={handleSubmit(submit)} noValidate>
      <Field label="Title *" error={errors.title}>
        <input type="text" placeholder="e.g. Prepare sprint demo" {...register("title")} />
      </Field>

      <Field label={`Description (${descLength}/500)`} error={errors.description}>
        <textarea rows={3} placeholder="Optional details" {...register("description")} />
      </Field>

      <div className="form-row">
        <Field label="Assignee *" error={errors.assignee}>
          <input type="text" placeholder="Full name" {...register("assignee")} />
        </Field>
        <Field label="Due date *" error={errors.dueDate}>
          <input type="date" min={today} {...register("dueDate")} />
        </Field>
      </div>

      <div className="form-row">
        <Field label="Priority *" error={errors.priority}>
          <select {...register("priority")}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </Field>
        <Field label="Status *" error={errors.status}>
          <select {...register("status")}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.replace("_", " ")}</option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Tags" error={errors.tags} hint="Comma separated, max 5 (e.g. design, auth)">
        <input type="text" placeholder="design, auth" {...register("tags")} />
      </Field>

      <div className="form-actions">
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>Cancel</button>
        )}
        <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Create task"}
        </button>
      </div>
    </form>
  );
}
