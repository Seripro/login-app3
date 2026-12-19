# login-app3

認証の仕組みを理解するために、セッション認証を自作した学習用アプリ。
メールアドレスでの登録・ログイン・ログアウトができる。
認証状態はContextで共有し、リロード時はCookieを使って復元する。

## 技術スタック

| 用途           | 技術                                                   |
| -------------- | ------------------------------------------------------ |
| フロントエンド | React / TypeScript / Vite                              |
| 状態共有       | Context API                                            |
| バックエンド   | Hono / Node.js 24                                      |
| DB             | SQLite（node:sqlite）/ Drizzle ORM・Kit                |
| 認証           | Cookie + DBセッション / scryptでパスワードをハッシュ化 |

## ディレクトリ構成

```text
.
├── client/
│   ├── main.tsx          # Reactの起動、AuthProviderの配置
│   ├── App.tsx           # 登録・ログイン画面
│   ├── AuthProvider.tsx  # 認証状態、API通信、useAuth
│   └── style.css
├── server/
│   ├── index.ts          # APIサーバーの起動
│   ├── auth.ts           # 認証エンドポイント
│   ├── password.ts       # パスワードのハッシュ化・照合
│   ├── session.ts        # セッションの発行・検証・削除
│   ├── schema.ts         # users・sessionsテーブルの定義
│   └── db.ts             # DB接続
├── vite.config.ts        # /apiをHonoへ転送する設定
├── drizzle.config.ts     # Drizzle Kitの設定
└── data/
    └── auth.sqlite       # SQLiteのDBファイル（自動生成）
```

## エンドポイント

| メソッド | パス               | 用途                     |
| -------- | ------------------ | ------------------------ |
| POST     | `/api/auth/signup` | ユーザー登録             |
| POST     | `/api/auth/login`  | ログイン                 |
| GET      | `/api/auth/me`     | ログイン中のユーザー取得 |
| POST     | `/api/auth/logout` | ログアウト               |
| GET      | `/api/health`      | 疎通確認                 |

## 各エンドポイントの詳細

### POST /api/auth/signup

メールアドレスとパスワードをJSONで送る。パスワードは8〜128文字。

```json
{ "email": "taro@example.com", "password": "learning-password" }
```

パスワードをハッシュ化してユーザーを保存し、セッションを発行する。
トークンは`HttpOnly`の`session_token` Cookieに設定。有効期限は7日間。

成功は`201`。入力不備は`400`、登録済みのメールアドレスは`409`。

### POST /api/auth/login

登録と同じ形式のJSONを送る。
保存済みのsaltでパスワードを再計算して照合し、一致すればセッションとCookieを発行する。

成功は`200`。入力不備は`400`、メールアドレスまたはパスワードが違えば`401`。
登録・ログインの成功時は、次の形式で返す。

```json
{ "user": { "id": "...", "email": "taro@example.com" } }
```

### GET /api/auth/me

Cookieのトークンから、有効期限内のセッションとユーザーを探す。
画面の初期表示やリロード時に、ログイン状態を復元するために使う。

成功は`200`で、上と同じユーザー情報を返す。Cookieなし・無効・期限切れは`401`。

### POST /api/auth/logout

Cookieに対応するセッションをDBから削除し、Cookieの削除も指示する。
他のセッションは残る。本文は不要で、成功時は本文なしの`204`。

curlで直接呼ぶ場合は、CSRF検証用に`Origin: http://127.0.0.1:3000`を付ける。

### GET /api/health

`200`と`{"ok":true}`を返す。
