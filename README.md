# login-app3

React Context API・Cookie・Honoでセッション認証を学ぶためのアプリ。
差分を追いやすいように、小さな単位で実装する。

## 1. Honoの起動

Node.js 24とnpmを使用。

```sh
npm install
npm run db:push
npm run dev
```

別のターミナルで動作を確認する。

```sh
curl http://127.0.0.1:3000/api/health
```

`{"ok":true}`が返れば成功。

`server/index.ts`ではHonoのアプリを作り、GETリクエストにJSONを返す。
`serve`は、そのアプリをNode.jsのHTTPサーバーとして起動する。

型チェック:

```sh
npm run typecheck
```

## 2. DrizzleとSQLite

`server/schema.ts`でDrizzleのテーブル定義を書く。
`server/db.ts`ではNode.js標準の`node:sqlite`で`data/auth.sqlite`を開き、
Drizzle経由で操作できるようにする。
使用中のNode.js 24ではSQLiteの実験的APIの警告が表示される。

テーブルの作成・変更は、API起動前に次のコマンドで反映する。

```sh
npm run db:push
```

`drizzle.config.ts`にスキーマとDBファイルの場所を指定している。
Drizzle Kitが定義とDBを比較し、必要な変更を適用する。
API起動時にはテーブルの作成・変更を行わない。再起動してもデータは残る。

`node:sqlite`のアダプターに対応する、公式手順の`drizzle-orm@rc`と
`drizzle-kit@rc`を使用している。
参考: [Drizzle公式のNode SQLite導入手順](https://orm.drizzle.team/docs/get-started/node-sqlite-new)

| テーブル | 保存するもの |
| --- | --- |
| `users` | メールアドレスとパスワードのハッシュ |
| `sessions` | ユーザーID、セッショントークンのハッシュ、有効期限 |

`sessions.userId`は`users.id`を参照する。存在しないユーザーのセッションは
保存できず、ユーザーを削除するとそのセッションも削除される。
`node:sqlite`はデフォルトで外部キー制約を有効にしている。

日時の列（`createdAt`・`expiresAt`）には`Date.now()`と同じミリ秒単位の
Unix時刻を保存する。
DBファイルは`.gitignore`の`data/`でGit管理から除外している。

## 3. パスワードのハッシュ化とユーザー登録

API起動後、メールアドレスとパスワードをJSONで送信する。

```sh
curl -i http://127.0.0.1:3000/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"taro@example.com","password":"learning-password"}'
```

成功すると`201`と`{"user":{"id":"...","email":"taro@example.com"}}`が返る。
登録後はセッションを発行し、`Set-Cookie`ヘッダーを返す。

処理は`server/auth.ts`から`server/password.ts`の順に追える。

1. Honoのvalidatorで入力を確認する。メールアドレスは前後の空白を除去して
   小文字に統一する。パスワードは8〜128文字で、空白の除去などの加工はしない。
2. ランダムなsaltを作り、Node.js標準の非同期scryptでパスワードをハッシュ化する。
3. Drizzleでユーザーを保存する。`passwordHash`には`塩の値:ハッシュ値`を保存する。
   saltを毎回変えるため、同じパスワードでも保存される値は異なる。
4. レスポンスにはIDとメールアドレスだけを含める。

入力不備は`400`、メールアドレスの重複は`409`を返す。
重複はDBのユニーク制約と`onConflictDoNothing`で扱う。

## 4. セッション発行とCookie

ユーザー登録・ログイン後、`server/auth.ts`から`server/session.ts`の`createSession`を呼ぶ。

1. ランダムな32バイトを作り、16進数文字列のトークンにする。
2. トークンをSHA-256でハッシュ化し、ユーザーIDと有効期限と一緒にDBへ保存する。
3. 元のトークンを`session_token` Cookieとしてブラウザに渡す。有効期限は7日間。

```text
ブラウザのCookie      DBのsessionsテーブル
session_token        userId / tokenHash / expiresAt
（元のトークン）        （トークンのハッシュ）
```

Cookieの`HttpOnly`はJavaScriptからの読み取りを禁止し、`SameSite=Lax`は
クロスサイトでの送信を制限する。`Path=/`でアプリ全体に送信し、
`NODE_ENV=production`では`Secure`を付けてHTTPSでのみ送信する。
ローカル開発はHTTPなので`Secure`を付けない。

Cookieの期限とDBの`expiresAt`には同じ時刻を設定している。
レスポンスのJSONにはトークンを含めない。
Cookieの設定には[HonoのCookieヘルパー](https://hono.dev/docs/helpers/cookie)を使う。

curlでもCookieを保存できる。登録済みのメールアドレスは`409`になるため、
必要に応じて例のメールアドレスを変更する。

```sh
curl -i -c /tmp/login-app3-cookies.txt http://127.0.0.1:3000/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"hanako@example.com","password":"learning-password"}'
```

受け取ったCookieから本人を確認する処理は、後述の`/api/auth/me`で使う。

## 5. ログイン

登録したメールアドレスとパスワードでログインする。

```sh
curl -i -c /tmp/login-app3-cookies.txt http://127.0.0.1:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"taro@example.com","password":"learning-password"}'
```

`server/auth.ts`の`/login`は次の順で処理する。

1. 登録と共通の`validateCredentials`で入力を確認する。
2. メールアドレスでユーザーを取得する。
3. `server/password.ts`の`verifyPassword`で、保存された`passwordHash`を
   saltとハッシュ値に分割する。入力されたパスワードと保存済みsaltを使い、
   登録時と同じ設定のscryptで再計算する。
4. `timingSafeEqual`でハッシュ値を比較する。この関数は、比較処理の時間から
   一致の度合いを推測されにくくするために使う。
5. 一致すれば新しいセッションを発行し、CookieとユーザーのID・メールアドレスを返す。

成功時は`200`。ユーザーが存在しない場合もパスワードが違う場合も、
同じメッセージで`401`を返す。照合に失敗した場合はセッションを作成しない。
保存済みのパスワードやハッシュ値をレスポンスに含めない。

## 6. セッション検証と本人情報の取得

登録またはログインで保存したCookieを付けて、自分のユーザー情報を取得する。

```sh
curl -i -b /tmp/login-app3-cookies.txt http://127.0.0.1:3000/api/auth/me
```

ブラウザでは、送信条件に合うCookieがリクエストに自動で付く。
curlでは`-b`でCookieファイルを指定する。

`server/auth.ts`の`/me`から、次の順に読む。

1. `getCookie`で`session_token`を取得する。Cookieがなければ`401`を返す。
2. `server/session.ts`の`getSessionUser`でトークンをSHA-256でハッシュ化する。
3. ハッシュが一致し、`expiresAt`が現在時刻より後のセッションを検索する。
4. `innerJoin`でセッションに対応するユーザーを取得する。
5. 見つかれば`200`と`{"user":{"id":"...","email":"..."}}`を返す。
   無効なトークン、期限切れ、削除済みセッションの場合は`401`を返す。

ブラウザがCookieを持っているだけではログイン済みと判断しない。
Cookieの期限とは別に、サーバー側でもDBの有効期限を確認する。
`Cache-Control: no-store`を付け、認証結果をキャッシュに保存させない。
このAPIはセッションの新規発行や有効期限の延長を行わない。

## 7. ログアウト

ログイン時に保存したCookieを付けてPOSTする。

```sh
curl -i -X POST \
  -b /tmp/login-app3-cookies.txt -c /tmp/login-app3-cookies.txt \
  -H 'Origin: http://127.0.0.1:3000' \
  http://127.0.0.1:3000/api/auth/logout
```

`server/auth.ts`の`/logout`から、次の順に読む。

1. `getCookie`でトークンを取得する。
2. `server/session.ts`の`deleteSession`でトークンをハッシュ化し、
   対応するセッションだけをDBから削除する。
3. `deleteCookie`で`Max-Age=0`のCookieを返し、ブラウザに削除を指示する。
   発行時と同じCookie名と`Path=/`を指定する。
4. 本文なしの`204`を返す。Cookieがない場合や、すでに削除済みの場合も同じ。

Cookieを消すだけでは、元のトークンを使ったリクエストを防げないため、
DBのセッションも削除する。他のブラウザなどで発行したセッションは残す。
ログアウト後に`/me`へアクセスすると`401`になる。

ログアウトは本文なしのPOSTも受け付けるので、Honoの`csrf()`を使い、
別サイトからのフォーム送信などを制限する。
ブラウザの同一オリジンからのfetchでは送信元のヘッダーが自動で付く。
curlでは上の例のように`Origin`を指定する。

## 8. Reactの画面とAPI通信

APIサーバーを`npm run dev`で起動し、別のターミナルで画面を起動する。

```sh
npm run dev:client
```

ブラウザで`http://127.0.0.1:5173`を開く。
登録・ログイン・ログアウトを操作でき、再読み込みすると`/me`で状態を復元する。

画面は`client/App.tsx`、認証の状態とAPI通信は`client/AuthProvider.tsx`にある。

- `useEffect`で起動時に`/me`を呼ぶ。`401`は未ログイン、通信失敗はエラーとして扱う。
- `submitCredentials`から`useAuth()`の`login`または`signup`を呼び、ユーザー情報を更新する。
- `logout`でセッションを削除し、成功後にReact側のユーザー情報も消す。
- 通信中は操作を無効にし、入力不備などはAPIからのメッセージを表示する。

Cookieはブラウザが保存・送信するため、Reactでトークンを読み書きしない。
`fetch`は`/api/auth/...`という相対パスで呼び、`vite.config.ts`のプロキシが
APIサーバーへ転送する。ブラウザからは同一オリジンへの通信になる。
`changeOrigin: false`でHostを維持し、HonoのCSRF検証でOriginと一致させる。
参考: [Viteのプロキシ設定](https://vite.dev/config/server-options.html#server-proxy)

ビルド確認:

```sh
npm run build
```

`dist/`に画面のビルド結果を出力する。配信環境の設定はこの段階では含めない。

## 9. AuthProviderとuseAuthによる状態共有

読む順番は`client/main.tsx` → `client/AuthProvider.tsx` → `client/App.tsx`。

`main.tsx`で`App`を`AuthProvider`で囲み、配下のコンポーネントから
同じ認証状態を読めるようにする。

```text
AuthProvider（認証の状態とAPI通信を持つ）
  └ App（useAuthで値と関数を受け取る）
```

`AuthProvider.tsx`の役割は次のとおり。

1. `createContext`で共有する値の型を定義する。
2. `AuthProvider`の`useState`でユーザー・初期確認中・通信中・エラーを管理する。
3. 起動時の`/me`、登録、ログイン、ログアウトのAPI通信を行う。
4. `AuthContext.Provider`の`value`で状態と操作関数を配下へ渡す。
5. `useAuth`で`useContext(AuthContext)`を呼び、その値を読み取る。

画面では次のように使う。

```tsx
const { user, loading, pending, error, login, signup, logout, clearError } = useAuth();
```

`login`と`signup`は成功時に`true`、失敗時に`false`を返す。
画面は成功後にパスワード欄を空にする。入力値やフォームのモードは
`App.tsx`に残しており、Contextでは共有しない。

同じProviderの配下なら、別のコンポーネントでも`useAuth()`で同じ値を読める。
状態が変わると、読み取っているコンポーネントの表示も更新される。
参考: [ReactのuseContext](https://react.dev/reference/react/useContext)

Contextが保存しているのはメモリ上のユーザー情報で、リロード後は`/me`で復元する。
APIへのアクセスを許可する判断は、引き続きHono側で行う。

## 今後の実装順

1. Honoの起動（実装済み）
2. SQLiteのusers・sessionsテーブル（実装済み）
3. パスワードのハッシュ化とユーザー登録（実装済み）
4. セッション発行とCookie（実装済み）
5. ログイン（実装済み）
6. セッション検証と本人情報の取得（実装済み）
7. ログアウト（実装済み）
8. Reactの画面とAPI通信（実装済み）
9. AuthProviderとuseAuthによる状態共有（実装済み）

各段階で動作を確認してから次に進む。
