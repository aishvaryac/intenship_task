import React, { createContext, useContext, useEffect, useState } from "react";
import API from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = async () => {
        try {
            const { data } = await API.get("/auth/me");
            setUser(data.user);
            return data.user;
        } catch {
            setUser(null);
            return null;
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { refreshUser(); }, []);

    const register = async (form) => {
        const { data } = await API.post("/auth/register", form);
        setUser(data.user);
        return data;
    };

    const login = async (form) => {
        const { data } = await API.post("/auth/login", form);
        setUser(data.user);
        return data;
    };

    const logout = async () => {
        try { await API.post("/auth/logout"); }
        finally { setUser(null); }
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
