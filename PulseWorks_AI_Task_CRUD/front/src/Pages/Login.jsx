import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [form, setForm] = useState({ email: "", password: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault(); setError(""); setBusy(true);
        try { await login(form); navigate(location.state?.from?.pathname || "/tasks", { replace: true }); }
        catch (err) { setError(err.response?.data?.message || "Login failed. Please try again."); }
        finally { setBusy(false); }
    };

    return <main className="min-h-[80vh] bg-slate-100 px-4 py-12">
        <form onSubmit={submit} className="mx-auto max-w-md space-y-5 rounded-2xl bg-white p-8 shadow">
            <div><p className="text-sm font-bold uppercase tracking-widest text-blue-700">PulseWorks AI</p><h1 className="mt-2 text-3xl font-bold">Welcome back</h1><p className="mt-2 text-slate-500">Sign in to manage your tasks.</p></div>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
            <label className="block text-sm font-semibold">Email<input required type="email" autoComplete="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} className="mt-1 w-full rounded-lg border p-3 font-normal" /></label>
            <label className="block text-sm font-semibold">Password<input required type="password" autoComplete="current-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} className="mt-1 w-full rounded-lg border p-3 font-normal" /></label>
            <button disabled={busy} className="w-full rounded-lg bg-blue-700 p-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{busy ? "Signing in..." : "Sign in"}</button>
            <p className="text-center text-sm text-slate-600">No account? <Link className="font-semibold text-blue-700" to="/register">Create a member account</Link></p>
        </form>
    </main>;
}
