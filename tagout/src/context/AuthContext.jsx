import { createContext, useContext, useMemo, useState } from 'react';
import { api } from '../api';

// Кто вошёл и с какой ролью. Студент 4 подключит сюда настоящий токен/сессию.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => api.currentUser());

  const value = useMemo(() => ({
    user,
    isCoordinator: user?.role === 'coordinator',
    async login(email) {
      const u = await api.login(email);
      setUser(u);
      return u;
    },
    logout() {
      api.logout();
      setUser(null);
    },
  }), [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
