import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/authApi';

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [farmer, setFarmer] = useState(null);
    const [loading, setLoading] = useState(true);

    // ── Restore session on app load ──────────────────────────
    useEffect(() => {
        const token = localStorage.getItem('access_token');
        const cached = localStorage.getItem('farmer_info');
        if (token && cached) {
            setFarmer(JSON.parse(cached));
        }
        setLoading(false);
    }, []);

    // ── Login ─────────────────────────────────────────────────
    const login = useCallback(async (identifier, password) => {
        const data = await authApi.login({ identifier, password });
        localStorage.setItem('access_token', data.access_token);
        localStorage.setItem('refresh_token', data.refresh_token);
        const farmerInfo = {
            id: data.farmer_id,
            full_name: data.full_name,
            preferred_language: data.preferred_language,
        };
        localStorage.setItem('farmer_info', JSON.stringify(farmerInfo));
        setFarmer(farmerInfo);
        return data;
    }, []);

    // ── Register ──────────────────────────────────────────────
    const register = useCallback(async (payload) => {
        const data = await authApi.register(payload);
        localStorage.setItem('access_token', data.access_token);
        localStorage.setItem('refresh_token', data.refresh_token);
        const farmerInfo = {
            id: data.farmer_id,
            full_name: data.full_name,
            preferred_language: data.preferred_language,
        };
        localStorage.setItem('farmer_info', JSON.stringify(farmerInfo));
        setFarmer(farmerInfo);
        return data;
    }, []);

    // ── Logout ────────────────────────────────────────────────
    const logout = useCallback(async () => {
        try {
            const refresh_token = localStorage.getItem('refresh_token');
            if (refresh_token) await authApi.logout({ refresh_token });
        } catch (_) { /* best effort */ }
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('farmer_info');
        setFarmer(null);
    }, []);

    // ── Update cached profile ─────────────────────────────────
    const updateFarmerCache = useCallback((updates) => {
        setFarmer(prev => {
            const next = { ...prev, ...updates };
            localStorage.setItem('farmer_info', JSON.stringify(next));
            return next;
        });
    }, []);

    const isAuthenticated = !!farmer;

    return (
        <AuthContext.Provider value={{ farmer, loading, isAuthenticated, login, register, logout, updateFarmerCache }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
