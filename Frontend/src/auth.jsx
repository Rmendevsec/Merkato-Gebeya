import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { api, session, homeFor } from "./api.js";

const Ctx = createContext(null);
export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    const data = await api("/auth/me");
    setUser(data.user);
    return data.user;
  }, []);

  useEffect(() => {
    (async () => {
      if (session.hasRefresh || session.access) {
        try {
          await load();
        } catch {
          session.clear();
        }
      }
      setReady(true);
    })();
  }, [load]);

  const signIn = useCallback(async (tokens) => {
    session.set(tokens);
    return await load();
  }, [load]);

  const signOut = useCallback(() => {
    session.clear();
    setUser(null);
    window.location.replace("/auth");
  }, []);

  return (
    <Ctx.Provider value={{ user, ready, signIn, signOut, reload: load }}>
      {children}
    </Ctx.Provider>
  );
}


export function RequireRole({ roles, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="page-loader">
        <div className="spinner" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.map((r) => r.toUpperCase()).includes(user.role)) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  return children;
}