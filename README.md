# login-app3

React Context API・Cookie・Honoでセッション認証を学ぶためのアプリ。
差分を追いやすいように、小さな単位で実装する。

## 1. Honoの起動

Node.js 24とnpmを使用。

```sh
npm install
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

## 今後の実装順

1. Honoの起動（ここまで実装済み）
2. SQLiteのusers・sessionsテーブル
3. パスワードのハッシュ化とユーザー登録
4. セッション発行とCookie
5. ログイン
6. セッション検証と本人情報の取得
7. ログアウト
8. Reactの画面とAPI通信
9. AuthProviderとuseAuthによる状態共有

各段階で動作を確認してから次に進む。
