import React, { useEffect, useState } from "react";
import API from "../services/api";

export default function Admin() {
    const [users, setUsers] = useState([]);
    const [error, setError] = useState("");
    useEffect(() => {
        API.get("/auth/users").then(({data}) => setUsers(data.data || []))
            .catch(err => setError(err.response?.data?.message || "Could not load users."));
    }, []);
    return <main className="min-h-screen bg-slate-100 px-4 py-10"><div className="mx-auto max-w-5xl rounded-2xl bg-white p-6 shadow">
        <h1 className="text-3xl font-bold text-slate-900">Admin · User Management</h1>
        <p className="mt-2 text-slate-600">Only administrators can access this page.</p>
        {error && <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-red-700">{error}</p>}
        <div className="mt-6 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-slate-500"><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Joined</th></tr></thead><tbody>{users.map(u=><tr key={u._id} className="border-b"><td className="p-3 font-medium">{u.name}</td><td className="p-3">{u.email}</td><td className="p-3 capitalize">{u.role}</td><td className="p-3">{new Date(u.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>
    </div></main>;
}
