# Bookmark Bases

[English](README.md) · 日本語

![Obsidian 1.12.4+](https://img.shields.io/badge/Obsidian-1.12.4%2B-7C3AED?logo=obsidian&logoColor=white) [![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE) [![GitHub Release](https://img.shields.io/github/v/release/temp176/obsidian-bookmark-bases?label=Release)](https://github.com/temp176/obsidian-bookmark-bases/releases/latest) [![CI](https://github.com/temp176/obsidian-bookmark-bases/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/temp176/obsidian-bookmark-bases/actions/workflows/check.yml)

Bookmark Bases は Obsidian の Bases に **Bookmarks** レイアウトを追加します。保存済みの Markdown ノートをブックマークのリストやカードとして表示できます。

[インストール](#手動でインストールする) · [サンプル](#サンプルを表示する) · [プロパティ](#プロパティを割り当てる) · [表示](#表示を調整する) · [編集](#ブックマークを編集する) · [画像](#画像を表示する) · [外部通信](#外部画像とプライバシー) · [ビルド](#ソースからビルドする)

![ブックマークのカード2件](docs/preview.png)

*架空のノートと代替アイコンによる静的プレビューです。実際の Obsidian のスクリーンショットではありません。*

外部リンクアイコン付きのタイトルは認証情報を含まない HTTP(S) のリンクを開きます。他のタイトルとファイルボタンはノートを開きます。検索・絞り込み・並べ替え・グループ化には Bases の機能を使います。フォルダやノートの種類に制約はありません。

## 手動でインストールする

1. Obsidian 1.12.4 以降で「設定 → コアプラグイン」から **Bases** を有効にします。
2. [最新リリース](https://github.com/temp176/obsidian-bookmark-bases/releases/latest) の **Assets** から `main.js`、`manifest.json`、`styles.css` をダウンロードします。
3. Vault 内に `.obsidian/plugins/bookmark-bases/` を作成し、3ファイルを直接入れます。
4. Obsidian を再起動し、「設定 → コミュニティプラグイン」で **Bookmark Bases** を有効にします。
5. Base を開き、**Bookmarks** レイアウトのビューを追加します。

## サンプルを表示する

テスト用 Vault の直下に [examples](examples/) フォルダを丸ごとコピーします。`examples/Bookmarks.base` で **Reading list**、**Cards**、**Compact reading**、**Natural cards** を切り替えられます。埋め込み表示は `examples/Embed.md` で確認できます。

Garden は herbs.png を画像とファビコンに使い、図書室は本文に画像を埋め込んでいます。Offline は画像なしの例です。

## プロパティを割り当てる

**Properties** で割り当てを変更したり、既定の割り当てを無効にしたりできます。既定のキーは `title`、 `source`、 `site`、 `domain`、 `author`、 `description`、 `image`、 `favicon`、 `created`、 `published`、 `tags`、 `status`、 `favorite` です。

表示項目は **Visibility** で選びます。source を隠すとタイトルからノートを開き、title を隠すとファイル名を表示します。site が空なら Show domain がオフでも domain、次に元 URL のホスト名を表示します。

## 表示を調整する

List arrangement の既定は Normal です。Compact ではタイトルを先頭に置き、サイト名・ドメイン・著者・日付を折り返し可能な1行にまとめ、その下に概要を置きます。従来の Compact spacing は引き続き余白だけを調整します。外部リンクのアイコンは有効な元 URL のあるタイトルにだけ付きます。

カードの Card height は既定の Equal で行内の高さを揃え、Natural で内容に合わせます。次の行は最も高いカードの下から始まります。Description lines は 1・2・3（既定）・5・Unlimited から選び、非表示は Visibility で指定します。

Maximum columns はカード表示時のみ表示され、リストに切り替えても値は保持されます。列数はペイン幅で制限され、グループごとに改行されます。3列分の幅があっても inbox が2件なら右に1枠空き、organized は次の行から始まります。

## ブックマークを編集する

**編集前にバックアップしてください。** 保存時に YAML の書式が変わったり、コメントが消えたりすることがあります。編集は既定でオフです。各ビューの **Editing** で項目ごとに有効にします。

- **タグ** — **＋** から候補を選ぶか、タグを入力して Enter を押します。**Save** で反映し、**Cancel** で破棄します。
- **ステータス** — ビューで候補を指定するか、プラグイン設定で共通プリセットを管理します。色の表示は Dot と Colored pill から選べます。候補が空でも **No status** で解除できます。プリセット **None** では編集できません。
- **お気に入り** — 星を押すとすぐに保存します。

編集できるのは Markdown のタグリスト、文字列のステータス、真偽値のお気に入りです。未設定の項目は保存時に作成します。ファイル・数式・非対応型は読み取り専用です。タグは最新値に差分を適用し、他の2項目は競合時に中断します。再度開いて確認してください。

## 画像を表示する

**Images** でサイズと切り抜きを設定します。ローカル画像は Vault 内パスか Wiki リンクで指定します。画像を非表示にするとサムネイル処理を省けます。

Image source は Property（既定）、Note body、Property or note body の3種類です。最後の設定では値が空、許可対象外、読み込み失敗のときに本文へ進みます。有効なプロパティ画像があれば本文を読みません。Never は Obsidian が索引化したローカル埋め込み（Wiki・Markdown）のみを対象にします。Automatic では YAML・コード・コメントを除く Markdown の HTTPS 画像も合わせて本文の記載順に試し、失敗したら次へ進みます。本文の読み取り失敗時も索引内のローカル画像を使えます。 例：`![[herbs.png]]`、`![Herbs](herbs.png)`。

外部画像は1行のインライン Markdown に対応し、URL 前後の空白、山括弧、引用符または丸括弧付きタイトルが使えます。URL 内の空白は %20 にし、深い括弧の入れ子には山括弧を使ってください。外部画像の参照形式、入れ子の代替テキスト、複数行の構文、HTML、裸の URL は対象外です。画像は書き戻しません。 例：`![Cover]( <https://example.org/a%20b.jpg> "Title" )`。

**Favicon** には ICO を含むローカル画像か許可済み HTTPS URL を使えます。未設定・禁止・失敗時には地球儀を表示します。Show favicon をオフにすると両方を隠します。

## 外部画像とプライバシー

外部画像は既定 **Never** です。**Automatic** は Vault 全体に適用され、HTTPS 画像の配信先や転送先に IP・パス・クエリが伝わる可能性があります。信頼できる画像のみ使用してください。許可は画像プロパティ、選択した本文画像、favicon に共通です。元ページの本文取得やファビコンの自動検索はしません。タイトルを開くとリンク先に移動します。利用状況の収集・ユーザー登録・独自の同期機能はありません。

## ソースからビルドする

Node.js 24 を使用します。

```sh
npm ci
npm run lint
npm run typecheck
npm run build
TEST_ARTIFACT=1 npm test
npm audit
```

テストには jsdom と模擬 Obsidian API を使います。[実機確認項目](QA.md)も参照してください。

## ライセンスと謝辞

[MIT ライセンス](LICENSE)。作者 temp176 の明示的な許諾を得て、[Post Bases 1.1.3](https://github.com/temp176/obsidian-post-bases/tree/1.1.3) の編集、プリセット、設定、スタイル、テストのコードを一部利用しています。Post Bases のインストールは不要です。
