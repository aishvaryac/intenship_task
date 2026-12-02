import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const signOut = async () => { await logout(); navigate("/login"); };

    return (
        <nav className="flex flex-wrap items-center justify-between gap-4 bg-blue-950 px-6 py-4 text-white shadow-lg md:px-8">
            <Link to="/" className="text-2xl font-bold">PulseWorks AI</Link>
            <div className="flex flex-wrap items-center gap-5 text-sm font-medium">
                <Link to="/" className="hover:text-yellow-300">Home</Link>
                <Link to="/about" className="hover:text-yellow-300">About</Link>
                <Link to="/contact" className="hover:text-yellow-300">Contact</Link>
                <Link to="/service" className="hover:text-yellow-300">Service</Link>
                <Link to="/products" className="hover:text-yellow-300">Products</Link>
                {user && <Link to="/tasks" className="hover:text-yellow-300">Tasks</Link>}
                {user?.role === "admin" && <Link to="/admin" className="hover:text-yellow-300">Admin</Link>}
                {!user ? <>
                    <Link to="/login" className="hover:text-yellow-300">Login</Link>
                    <Link to="/register" className="rounded-lg bg-white px-3 py-2 text-blue-950 hover:bg-yellow-300">Register</Link>
                </> : <>
                    <span className="text-blue-200">{user.name} · {user.role}</span>
                    <button onClick={signOut} className="rounded-lg border border-blue-300 px-3 py-2 hover:bg-blue-800">Logout</button>
                </>}
            </div>
        </nav>
    );
};
export default Navbar;
