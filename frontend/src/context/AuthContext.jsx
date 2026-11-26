import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { authService } from "../services/authService";
import { clearStoredApiToken } from "../services/copilotService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    let active = true;
    authService
      .getCurrentUser()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      restoring,
      async login(email, password) {
        const response = await authService.login({ email, password });
        setUser(response.user);
        return response.user;
      },
      async register(payload) {
        const response = await authService.register(payload);
        setUser(response.user);
        return response.user;
      },
      logout() {
        authService.logout();
        clearStoredApiToken();
        sessionStorage.clear();
        localStorage.clear();
        setUser(null);
      },
    }),
    [user, restoring]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
