import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function RegisterPage() {
    const { register } = useAuth();
    const navigate = useNavigate();
    const [form, setForm] = useState({ name: "", email: "", password: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault(); setError(""); setBusy(true);
        try { await register(form); navigate("/tasks", { replace: true }); }
        catch (err) { setError(err.message); }
        finally { setBusy(false); }
    };

    return <main style={styles.page}><form onSubmit={submit} style={styles.card}>
        <h1>Create account</h1><p>Join PulseWorks AI</p>
        {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
        <label>Full name<input style={styles.input} required minLength="2" maxLength="60" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label>Email<input style={styles.input} type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
        <label>Password<input style={styles.input} type="password" required minLength="8" maxLength="72" autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
        <small>Password must contain at least 8 characters.</small>
        <button style={styles.button} disabled={busy}>{busy ? "Creating account..." : "Register"}</button>
        <p>Already registered? <Link to="/login">Login</Link></p>
    </form></main>;
}
const styles = {
    page: { minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "#f4f7fb" },
    card: { width: "min(100%, 420px)", display: "grid", gap: 16, padding: 32, borderRadius: 16, background: "white", boxShadow: "0 8px 30px #10204018" },
    input: { display: "block", width: "100%", boxSizing: "border-box", padding: 12, marginTop: 6, border: "1px solid #ccd4df", borderRadius: 8 },
    button: { padding: 13, border: 0, borderRadius: 8, color: "white", background: "#12203a", cursor: "pointer" }
};
