import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Register() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({ name: "", email: "", password: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault(); setError(""); setBusy(true);
        try { await register(form); navigate("/tasks", { replace: true }); }
        catch (err) { setError(err.response?.data?.message || "Registration failed. Please try again."); }
        finally { setBusy(false); }
    };

    return <main className="min-h-[80vh] bg-slate-100 px-4 py-12">
        <form onSubmit={submit} className="mx-auto max-w-md space-y-5 rounded-2xl bg-white p-8 shadow">
            <div><p className="text-sm font-bold uppercase tracking-widest text-blue-700">PulseWorks AI</p><h1 className="mt-2 text-3xl font-bold">Create account</h1><p className="mt-2 text-slate-500">New registrations receive the Member role.</p></div>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
            <label className="block text-sm font-semibold">Full name<input required maxLength="80" autoComplete="name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="mt-1 w-full rounded-lg border p-3 font-normal" /></label>
            <label className="block text-sm font-semibold">Email<input required type="email" autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="mt-1 w-full rounded-lg border p-3 font-normal" /></label>
            <label className="block text-sm font-semibold">Password<input required type="password" minLength="8" autoComplete="new-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="mt-1 w-full rounded-lg border p-3 font-normal" /><span className="mt-1 block text-xs font-normal text-slate-500">Use at least 8 characters.</span></label>
            <button disabled={busy} className="w-full rounded-lg bg-blue-700 p-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{busy ? "Creating account..." : "Create account"}</button>
            <p className="text-center text-sm text-slate-600">Already registered? <Link className="font-semibold text-blue-700" to="/login">Sign in</Link></p>
        </form>
    </main>;
}
