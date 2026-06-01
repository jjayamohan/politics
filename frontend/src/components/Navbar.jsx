import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate("/");
    setOpen(false);
  }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 font-bold text-xl text-saffron">
          <span className="text-2xl">🗳️</span>
          <span>Politicians</span>
        </Link>

        <div className="hidden sm:flex items-center gap-6 text-sm font-medium text-gray-700">
          <Link to="/search" className="hover:text-saffron transition-colors">Search</Link>
          <Link to="/about" className="hover:text-saffron transition-colors">About</Link>
          {user?.role === "admin" && (
            <Link to="/admin" className="hover:text-saffron transition-colors">Admin</Link>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-3">
          {user ? (
            <div className="relative">
              <button
                onClick={() => setOpen(!open)}
                className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-saffron"
              >
                <span className="w-8 h-8 rounded-full bg-saffron text-white flex items-center justify-center font-bold uppercase">
                  {user.name?.[0] || "U"}
                </span>
                <span>{user.name}</span>
                <span className="text-xs">▼</span>
              </button>
              {open && (
                <div className="absolute right-0 mt-2 w-44 bg-white rounded-lg shadow-lg border border-gray-100 py-1 z-50">
                  <div className="px-4 py-2 text-xs text-gray-500 border-b border-gray-100">
                    Rep: {user.reputation} pts
                  </div>
                  {user.role === "admin" && (
                    <Link to="/admin" onClick={() => setOpen(false)} className="block px-4 py-2 text-sm hover:bg-gray-50">
                      Admin Panel
                    </Link>
                  )}
                  <button onClick={handleLogout} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="btn-secondary text-sm py-1.5 px-4">Sign in</Link>
              <Link to="/register" className="btn-primary text-sm py-1.5 px-4">Register</Link>
            </>
          )}
        </div>

        {/* Mobile hamburger */}
        <button className="sm:hidden p-2" onClick={() => setOpen(!open)}>
          <span className="block w-5 h-0.5 bg-gray-700 mb-1"></span>
          <span className="block w-5 h-0.5 bg-gray-700 mb-1"></span>
          <span className="block w-5 h-0.5 bg-gray-700"></span>
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="sm:hidden border-t border-gray-100 bg-white px-4 py-3 space-y-2 text-sm font-medium">
          <Link to="/search" onClick={() => setOpen(false)} className="block py-2 text-gray-700 hover:text-saffron">Search</Link>
          <Link to="/about" onClick={() => setOpen(false)} className="block py-2 text-gray-700 hover:text-saffron">About</Link>
          {user?.role === "admin" && (
            <Link to="/admin" onClick={() => setOpen(false)} className="block py-2 text-gray-700 hover:text-saffron">Admin</Link>
          )}
          <hr className="border-gray-100" />
          {user ? (
            <button onClick={handleLogout} className="block w-full text-left py-2 text-red-600">Sign out</button>
          ) : (
            <div className="flex gap-2 pt-1">
              <Link to="/login" onClick={() => setOpen(false)} className="flex-1 btn-secondary text-center text-sm py-2">Sign in</Link>
              <Link to="/register" onClick={() => setOpen(false)} className="flex-1 btn-primary text-center text-sm py-2">Register</Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
