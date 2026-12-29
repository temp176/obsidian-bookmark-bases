# Bookmark Bases

Browse existing Markdown web clips in Obsidian Bases. Switch between a compact reading list and responsive cards. The title opens a valid HTTP(S) source without credentials, otherwise it opens the note. The file button always opens the note. Search, grouping, filters and sorting belong to Bases. No folder or note type is required.

![Static illustration of two bookmark cards with synthetic notes](docs/preview.png)

*Static preview using synthetic notes and substitute icons. This is not an Obsidian screenshot.*
*架空のノートと代替アイコンによる静的プレビューです。実機画面ではありません。*

## BRAT testing after a release is available

Use a disposable vault. Install and enable [BRAT](https://github.com/TfTHacker/obsidian42-brat) from Community plugins. In BRAT settings choose **Add beta plugin**, enter `temp176/obsidian-bookmark-bases`, select the specific version `0.1.0`, install, and check that Bookmark Bases is enabled. A draft or CI ZIP is insufficient. For a private repository, only an authorized tester should enter their own fine-grained GitHub token in BRAT, limited to this repository and read-only Contents. Set a short expiry, keep the test vault out of sync and backups, never share the token, and revoke it after testing. Treat beta code as trusted only after review.

## Try the private build

Use a disposable vault with Obsidian 1.12.4 or later and the Bases core plugin enabled. From a successful **Check Bookmark Bases** workflow run, download the **bookmark-bases** artifact and unpack main.js, manifest.json and styles.css into `.obsidian/plugins/bookmark-bases/`. Reload and enable Bookmark Bases. Copy the examples folder to the test vault root (Garden uses examples/herbs.png, 図書室 uses a body embed and Offline has neither) and open Bookmarks.base or Embed.md. In another Base add a **Bookmarks** view.

- Layout controls list/cards and compact spacing. Maximum columns appears only in Cards and keeps its value in List. The available pane width can reduce the number of columns. Groups start separate rows, so two inbox notes leave an empty slot in a three-column grid. Images controls size and cropping. Visibility controls each mapped field. Hiding source turns titles into note links. Hiding title uses the filename.
- Properties defaults to title, source, site, domain, author, description, image, favicon, created, published, tags, status and favorite. Override any mapping or disable defaults. Site falls back to domain and then the source host even when Show domain is off. Use a vault path or wiki link for a local raster image.
- Editing starts off per view. Enable individual fields. Press +, choose a suggestion or enter a tag and press Enter, then Save. Cancel discards drafts. Choose status values in the view's Status options or manage reusable presets in plugin settings. Choose Dot or Colored pill for colors. No status clears an existing value even with no custom choices. Preset None disables status editing. The star saves immediately.
- Only compatible Markdown frontmatter fields are editable (tag list, text status, boolean favorite). Missing fields are created on save. File and formula mappings are read-only. Tag changes merge with the latest list. Conflicting status or favorite edits are rejected. Reopen the editor after a conflict. Back up first. Obsidian's processFrontMatter can reformat YAML and remove comments.

## Reading layout and images

- **List arrangement** defaults to Normal. Compact puts the title first, combines site, domain, author and dates into a wrapping line, then shows the description. **Compact spacing** still only reduces spacing in either layout. The external-link icon marks valid web titles.
- In Cards, **Card height** defaults to Equal within each row. Natural lets each card end after its content. The next row still starts below the tallest card. **Description lines** offers 1, 2, 3 (default), 5 and Unlimited. Use Visibility to hide the description.
- **Image source** defaults to Property. Note body looks for indexed local embeds such as `![[herbs.png]]` or `![Herbs](herbs.png)`. Property or note body tries the property first and falls back on missing, blocked or failed images. A working property skips body scanning. Body candidates are tried in document order, skipping blocked or failed images. Never uses only Obsidian-indexed local embeds. Automatic merges these with inline HTTPS Markdown images outside frontmatter, code and comments. If the read fails, indexed local images remain available.
- External body images support single-line Markdown such as `![Cover]( <https://example.org/a%20b.jpg> "Title" )`, whitespace around the destination and optional single-quoted, double-quoted or parenthesized titles. Encode spaces inside URLs. Use angle brackets for deeply nested parentheses. Reference-style external images, nested alt text, multiline markup, HTML and plain URLs are outside this parser's scope. No image is written back. Hide image to skip thumbnail processing.
- **Favicon** uses the mapped favicon property. It accepts local raster files (including ICO) and permitted HTTPS URLs. A missing, blocked or broken icon falls back to a globe beside site information. Hide favicon to remove both. No domain lookup is performed.
- Compare the **Compact reading** and **Natural cards** examples with the original two views. Garden reuses the sample PNG as its icon. The Japanese sample contains a local body embed.

## Privacy and scope

External images default to Never. Automatic applies across this vault and allows HTTPS image requests to hosts specified by visible image or favicon properties and eligible note body images when selected, potentially including redirects. Hosts can see your IP, request path and query string. Use only trusted sources. Opening a title sends you to its destination. No page extraction, automatic favicon discovery, analytics, registration or separate sync. No runtime dependency on Post Bases.

Independent project for saved links. With the author's explicit permission, editing, preset, settings, styling and test code was adapted from [Post Bases 1.1.3](https://github.com/temp176/obsidian-post-bases/tree/1.1.3) by contributor temp176. See [MIT license](LICENSE). Community directory submission requires separate review of authorization and fork policies.

## Development

Node 24. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm test` and `npm audit`. Set TEST_ARTIFACT=1 when testing the built main.js. Only three files listed above are distributed. The suite uses simulated Obsidian APIs and jsdom. See [device checklist](QA.md) before deployment.

## 日本語

**リリース後の BRAT 検証**　使い捨て Vault でコミュニティプラグインの BRAT を有効にし、設定の Add beta plugin に `temp176/obsidian-bookmark-bases` を入力します。バージョン `0.1.0` を指定して導入し、Bookmark Bases が有効か確認します。下書きや CI の ZIP だけでは導入できません。非公開の場合、閲覧権限のある本人が、このリポジトリだけに限定した短期間の fine-grained PAT（Contents 読み取りのみ）を BRAT に設定してください。トークンは共有せず、検証 Vault を同期・バックアップから除外し、終了時に失効させます。

既存の Markdown クリップを Bases の「Bookmarks」で一覧・カード表示します。フォルダや type の指定は不要です。検索・フィルター・並び替え・グループ化は Bases 標準です。タイトルは認証情報のない HTTP(S) を開き、無効・未設定ならノートを開きます。ファイルボタンは常にノートを開きます。

Obsidian 1.12.4 以上のテスト用 Vault で Bases を有効にしてください。GitHub Actions の Check Bookmark Bases 成功時に bookmark-bases 成果物を取得し、上記3ファイルを `.obsidian/plugins/bookmark-bases/` に展開します。再読み込み後に有効化し、examples をコピーして Bookmarks.base と Embed.md を開きます。自分の Base では Bookmarks ビューを追加します。

Maximum columns はカード表示時のみ表示され、リストに切り替えても値は保持されます。列数はペイン幅で制限され、グループごとに改行されます。3列分の幅があっても inbox が2件なら右に1枠空き、organized は次の行から始まります。

Layout で表示方式・列数上限・密度、Visibility で表示項目、Properties で上記の既定キーと割当、Images で画像サイズと切り抜きを設定します。source を隠すとタイトルはノートへ移動し、title を隠すとファイル名を表示します。site が空なら Show domain がオフでも domain、次に元 URL のホスト名を表示します。examples を Vault 直下に置くと、既定の Property では Garden に herbs.png が表示され、Note body では図書室の本文埋め込みを確認できます。ローカル画像は Vault 内パスか Wiki リンクを使います。

Editing はビューごとに既定オフです。＋で候補を選ぶか新規タグを入力して Enter、Save で反映、Cancel で破棄します。Status で候補と色を指定し、共通プリセットはプラグイン設定で管理します。Custom の候補が空でも既存値を No status で解除できます。プリセット None は編集不可です。星は即時保存します。編集対象はタグのリスト、文字列のステータス、真偽値のお気に入りです。ファイル・数式・非対応型は読み取り専用です。タグは最新値へ差分適用し、他の2項目は競合時に中断します。再度開いて確認してください。YAML の再整形・コメント消失に備えてバックアップしてください。

List arrangement の既定は Normal です。Compact ではタイトルを先頭に置き、サイト名・ドメイン・著者・日付を折り返し可能な1行にまとめ、その下に概要を置きます。従来の Compact spacing は引き続き余白だけを調整します。外部リンクのアイコンは有効な元 URL のあるタイトルにだけ付きます。

カードの Card height は既定の Equal で行内の高さを揃え、Natural で内容に合わせます。次の行は最も高いカードの下から始まります。Description lines は 1・2・3（既定）・5・Unlimited から選び、非表示は Visibility で指定します。

Image source は Property（既定）、Note body、Property or note body の3種類です。最後の設定では値が空、許可対象外、読み込み失敗のときに本文へ進みます。有効なプロパティ画像があれば本文を読みません。Never は Obsidian が索引化したローカル埋め込み（Wiki・Markdown）のみを対象にします。Automatic では YAML・コード・コメントを除く Markdown の HTTPS 画像も合わせて本文の記載順に試し、失敗したら次へ進みます。本文の読み取り失敗時も索引内のローカル画像を使えます。

外部画像は1行のインライン Markdown に対応し、URL 前後の空白、山括弧、引用符または丸括弧付きタイトルが使えます。URL 内の空白は %20 にし、深い括弧の入れ子には山括弧を使ってください。外部画像の参照形式、入れ子の代替テキスト、複数行の構文、HTML、裸の URL は対象外です。画像は書き戻しません。favicon にはローカル画像か許可済み HTTPS URL を使えます。未設定・禁止・失敗時には地球儀を表示します。Show favicon をオフにすると両方を隠します。Compact reading と Natural cards のサンプルで比較できます。

外部画像は既定 Never です。Automatic は Vault 全体に適用され、HTTPS 画像の配信先や転送先に IP・パス・クエリが伝わる可能性があります。信頼できる画像のみ使用してください。許可は画像プロパティ、選択した本文画像、favicon に共通です。元ページの本文取得やファビコンの自動検索はしません。Post Bases の実行時依存はありません。権利者 temp176 の許諾で MIT コードを一部流用しています。公開審査は別途必要です。実機確認項目は [QA](QA.md) を参照してください。
