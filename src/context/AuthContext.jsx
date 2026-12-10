import { createContext, useContext, useEffect, useState } from "react";

const AuthContext = createContext(null);
const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api";

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = async () => {
        try {
            const response = await fetch(`${API}/auth/me`, { credentials: "include" });
            const data = await response.json();
            setUser(response.ok ? data.user : null);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { refreshUser(); }, []);

    const register = async (values) => {
        const response = await fetch(`${API}/auth/register`, {
            method: "POST", credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Registration failed");
        setUser(data.user);
        return data;
    };

    const login = async (values) => {
        const response = await fetch(`${API}/auth/login`, {
            method: "POST", credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(values)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Login failed");
        setUser(data.user);
        return data;
    };

    const logout = async () => {
        await fetch(`${API}/auth/logout`, { method: "POST", credentials: "include" });
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, loading, register, login, logout, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => {
    const value = useContext(AuthContext);
    if (!value) throw new Error("useAuth must be used inside AuthProvider");
    return value;
};
