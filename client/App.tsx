import { useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";

export function App() {
  const { user, loading, pending, error, login, signup, logout, clearError } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function submitCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const success = mode === "login"
      ? await login(email, password)
      : await signup(email, password);
    if (success) {
      setPassword("");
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
              clearError();
            }}
          >
            {mode === "login" ? "ユーザー登録へ" : "ログインへ"}
          </button>
        </section>
      )}
    </main>
  );
}
