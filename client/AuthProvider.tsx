import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type User = { id: string; email: string };
type AuthContextValue = {
  user: User | null;
  loading: boolean;
  pending: boolean;
  error: string;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function restoreSession() {
      try {
        const response = await fetch("/api/auth/me");
        if (response.status === 401) {
          setUser(null);
          return;
        }
        if (!response.ok) throw new Error("セッション取得失敗");
        const data = await response.json();
        setUser(data.user);
      } catch {
        setError("ログイン状態を確認できません。APIサーバーを確認して再読み込みしてください。");
      } finally {
        setLoading(false);
      }
    }

    void restoreSession();
  }, []);

  async function authenticate(mode: "login" | "signup", email: string, password: string) {
    setPending(true);
    setError("");

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error);
        return false;
      }
      setUser(data.user);
      return true;
    } catch {
      setError("処理に失敗しました。APIサーバーを確認して再度お試しください。");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function logout() {
    setPending(true);
    setError("");

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("ログアウト失敗");
      setUser(null);
    } catch {
      setError("ログアウトできませんでした。再度お試しください。");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthContext.Provider value={{
      user, loading, pending, error,
      login: (email, password) => authenticate("login", email, password),
      signup: (email, password) => authenticate("signup", email, password),
      logout,
      clearError: () => setError(""),
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuthはAuthProviderの内側で使ってください");
  }
  return context;
}
