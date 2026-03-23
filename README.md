# TOEFL単語テスト

Next.js + Prisma + PostgreSQL で作った、`Shinta` / `Marika` 向けの 2 人用 TOEFL 単語テストアプリです。認証は使わず、ホーム画面でユーザーを選択して利用します。

## 主な機能

- ユーザー選択: `Shinta` / `Marika`
- 単語データ更新: `.xlsx` / `.csv` アップロード
- 複数範囲指定の通常テスト
- 苦手単語だけテスト
- 英語→日本語 4択問題
- 全問まとめて表示、まとめて採点
- 苦手単語統計 (`shownCount`, `wrongCount`)
- 学習記録カレンダー
- 習得率グラフ

## 必要環境

- Node.js 20 以上
- npm 10 以上 または pnpm 9 以上
- PostgreSQL 15 以上

## 環境変数

`.env` を作成して以下を設定します。

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/toefl_word_test?schema=public"
```

## セットアップ手順

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

起動後は [http://localhost:3000](http://localhost:3000) を開いてください。

## マイグレーションと seed

- `npx prisma migrate dev --name init`
- `npx prisma db seed`

seed では以下の 2 ユーザーを作成します。

- `Shinta`
- `Marika`

また、各ユーザーの初期設定として `enToJaCount=10`, `jaToEnCount=10` を保存します。

## Excel / CSV の列名仕様

以下の列名をそのまま読み込みます。

- `index`
- `word_class`
- `word`
- `translated_1`
- `tranlated_2`
- `translated_3`
- `translated_4`
- `translated_5`

注意:

- 2つ目の日本語列は typo を含んだ `tranlated_2` を正式対応しています。
- 文字列は trim して保存します。
- 空文字は `null` 扱いです。
- `index`, `word`, `translated_1` が欠けた行はスキップし、エラー一覧に返します。
- 同じ `index` と `word` の行は1つの英単語として統合し、意味を追加します。
- 同じ `index` に別の `word` がある行はエラーにします。
- 既存 `index` は更新、未登録 `index` は追加します。
- 既存にない単語の削除は行いません。

## 画面構成

- `/` ホーム
- `/menu` メニュー
- `/test` 単語テスト
- `/weak-words` 苦手単語
- `/records` 学習記録
- `/upload` 単語データ更新
- `/settings` テスト設定変更 / 範囲変更

## API 一覧

- `GET /api/users`
- `GET /api/settings?userId=`
- `POST /api/settings`
- `POST /api/ranges`
- `POST /api/words/upload`
- `GET /api/words/lookup?indices=`
- `POST /api/tests/create`
- `POST /api/tests/submit`
- `GET /api/weak-words?userId=`
- `GET /api/records?userId=`
- `GET /api/mastery?userId=`

## 実装メモ

- 中断中のテストはサーバー保存しません。
- 採点と `TestSession` / `TestQuestion` / `WordStat` 更新は Prisma transaction で行います。
- `ja_to_en` は `(品詞: 意味)` のうち 1 つをランダムに出題します。
- `en_to_ja` は4択で、同じ英単語に属する意味を選べば正解です。
- 英語→日本語の4択候補は、そのテストの出題候補全体から選ばれます。
- `ja_to_en` は英単語と大小文字を無視して比較します。

## 補足

この環境では Node.js が見つからず、`npm install` / `prisma migrate` / `next dev` の実行確認は行えていません。上記手順で依存関係を入れたうえでローカル実行してください。
