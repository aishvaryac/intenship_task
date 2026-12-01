import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { settingsSchema } from "../schemas/settingsSchema.js";
import { PRIORITIES } from "../schemas/taskSchema.js";
import { pingExternalApi } from "../services/externalTasks.js";
import { clearApiCache } from "../services/apiClient.js";
import { useAsync } from "../hooks/useAsync.js";
import { env } from "../config/env.js";

export default function SettingsPage({ settings, onSave, onResetSettings, onRemoveImported, onResetTasks }) {
  const [saved, setSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const {
    register, handleSubmit, formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(settingsSchema), defaultValues: settings, mode: "onTouched" });

  const ping = useAsync(({ signal }) => pingExternalApi({ signal }));

  const submit = (data) => {
    onSave(data);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <>
      <h1 className="page-title">Settings</h1>

      <section className="panel" aria-label="Preferences">
        <h2>Preferences</h2>
        <form className="task-form" onSubmit={handleSubmit(submit)} noValidate>
          <label className="field">
            <span className="field__label">Display name</span>
            <input type="text" {...register("displayName")} />
            {errors.displayName && <small className="field__error" role="alert">{errors.displayName.message}</small>}
          </label>
          <div className="form-row">
            <label className="field">
              <span className="field__label">Default task priority</span>
              <select {...register("defaultPriority")}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field__label">Tasks per API import (1-20)</span>
              <input type="number" min={1} max={20} {...register("importLimit")} />
              {errors.importLimit && <small className="field__error" role="alert">{errors.importLimit.message}</small>}
            </label>
          </div>
          <label className="check">
            <input type="checkbox" {...register("compactCards")} />
            <span>Compact task cards</span>
          </label>
          <div className="form-actions">
            {saved && <span className="saved" role="status">Saved ✓</span>}
            <button type="button" className="btn btn--ghost" onClick={onResetSettings}>Restore defaults</button>
            <button type="submit" className="btn btn--primary" disabled={!isDirty}>Save changes</button>
          </div>
        </form>
      </section>

      <section className="panel" aria-label="External API">
        <h2>External API</h2>
        <dl className="kv">
          <div><dt>Base URL</dt><dd>{env.externalApi.baseUrl}</dd></div>
          <div><dt>Allowed hosts</dt><dd>{env.externalApi.allowedHosts.join(", ") || "none"}</dd></div>
          <div><dt>Timeout</dt><dd>{env.externalApi.timeoutMs / 1000}s, up to 2 retries on network/5xx</dd></div>
        </dl>
        <div className="form-actions form-actions--left">
          <button className="btn btn--ghost" onClick={() => ping.run()} disabled={ping.loading}>
            {ping.loading ? "Testing…" : "Test connection"}
          </button>
          <button className="btn btn--ghost" onClick={clearApiCache}>Clear response cache</button>
        </div>
        <div aria-live="polite">
          {ping.status === "success" && <p className="alert alert--ok">Connected · {ping.data} ms</p>}
          {ping.status === "error" && <p className="alert alert--error" role="alert">{ping.error.message}</p>}
        </div>
      </section>

      <section className="panel" aria-label="Data">
        <h2>Data</h2>
        <p className="hint">Tasks are stored in this browser only.</p>
        <div className="form-actions form-actions--left">
          <button className="btn btn--ghost" onClick={onRemoveImported}>Remove imported tasks</button>
          {!confirmReset ? (
            <button className="btn btn--danger" onClick={() => setConfirmReset(true)}>Reset all tasks…</button>
          ) : (
            <>
              <span className="text-danger">This replaces all tasks with the sample data.</span>
              <button className="btn btn--danger" onClick={() => { onResetTasks(); setConfirmReset(false); }}>Confirm reset</button>
              <button className="btn btn--ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
            </>
          )}
        </div>
      </section>

      <p className="hint">{env.appName} v{env.appVersion} · {env.appEnv}</p>
    </>
  );
}
