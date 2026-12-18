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
Unix時刻を保存する。ユーザーとセッションの登録処理は次の段階で追加する。
DBファイルは`.gitignore`の`data/`でGit管理から除外している。

## 今後の実装順

1. Honoの起動（実装済み）
2. SQLiteのusers・sessionsテーブル（実装済み）
3. パスワードのハッシュ化とユーザー登録
4. セッション発行とCookie
5. ログイン
6. セッション検証と本人情報の取得
7. ログアウト
8. Reactの画面とAPI通信
9. AuthProviderとuseAuthによる状態共有

各段階で動作を確認してから次に進む。
