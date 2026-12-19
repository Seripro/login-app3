import { useEffect, useState, type FormEvent } from "react";

type User = { id: string; email: string };

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
        return;
      }
      setUser(data.user);
      setPassword("");
    } catch {
      setError("処理に失敗しました。APIサーバーを確認して再度お試しください。");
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

  const title = mode === "login" ? "ログイン" : "ユーザー登録";

  return (
    <main>
      <h1>認証の練習</h1>
      {error && <p role="alert">{error}</p>}

      {loading ? (
        <p role="status">ログイン状態を確認中…</p>
      ) : user ? (
        <section aria-labelledby="user-heading">
          <h2 id="user-heading">ログイン中</h2>
          <p>{user.email}</p>
          <button onClick={logout} disabled={pending}>
            {pending ? "処理中…" : "ログアウト"}
          </button>
        </section>
      ) : (
        <section aria-labelledby="form-heading">
          <h2 id="form-heading">{title}</h2>
          <form onSubmit={submitCredentials}>
            <fieldset disabled={pending}>
              <label htmlFor="email">メールアドレス</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <label htmlFor="password">パスワード（8〜128文字）</label>
              <input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button type="submit">{pending ? "処理中…" : title}</button>
            </fieldset>
          </form>
          <button
            className="switch-mode"
            disabled={pending}
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "ユーザー登録へ" : "ログインへ"}
          </button>
        </section>
      )}
    </main>
  );
}
