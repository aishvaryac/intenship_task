import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

export default function AdminUsersPage() {
    const { user } = useAuth();
    const [users, setUsers] = useState([]);
    const [error, setError] = useState("");

    const load = async () => {
        const response = await fetch(`${API}/users`, { credentials: "include" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not load users");
        setUsers(data.data);
    };

    useEffect(() => { load().catch(err => setError(err.message)); }, []);

    const changeRole = async (id, role) => {
        setError("");
        const response = await fetch(`${API}/users/${id}/role`, {
            method: "PATCH", credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ role })
        });
        const data = await response.json();
        if (!response.ok) return setError(data.message || "Could not update role");
        setUsers(current => current.map(item => item._id === id ? data.data : item));
    };

    const removeUser = async (id) => {
        if (!window.confirm("Delete this user account?")) return;
        const response = await fetch(`${API}/users/${id}`, { method: "DELETE", credentials: "include" });
        const data = await response.json();
        if (!response.ok) return setError(data.message || "Could not delete user");
        setUsers(current => current.filter(item => item._id !== id));
    };

    return <section style={{ padding: 28 }}>
        <h1>User management</h1>
        <p>Signed in as {user?.name} · Admin</p>
        {error && <p role="alert" style={{ color: "#b42318" }}>{error}</p>}
        <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th align="left">Name</th><th align="left">Email</th><th align="left">Role</th><th>Actions</th></tr></thead>
            <tbody>{users.map(item => <tr key={item._id} style={{ borderTop: "1px solid #ddd" }}>
                <td style={{ padding: 12 }}>{item.name}</td><td>{item.email}</td>
                <td><select value={item.role} disabled={item._id === user?.id || item._id === user?._id} onChange={e => changeRole(item._id, e.target.value)}>
                    <option value="member">Member</option><option value="admin">Admin</option>
                </select></td>
                <td><button disabled={item._id === user?.id || item._id === user?._id} onClick={() => removeUser(item._id)}>Delete</button></td>
            </tr>)}</tbody>
        </table></div>
    </section>;
}
