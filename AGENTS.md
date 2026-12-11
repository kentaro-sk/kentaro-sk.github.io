<!-- GENERATED FILE: Edit ai-instructions/ws__personal__portfolio/shared.md, then run scripts/sync-agent-instructions.ps1 -Action Sync. -->

# AGENTS.md — portfolio プロジェクト固有ガイドライン

このファイルは親ディレクトリ（ワークスペースルート）の `AGENTS.md` に追加・上書きする
プロジェクト固有のルールを定義します。このプロジェクトのみに適用されます。

---

## プロジェクト情報

- **プロジェクト名**: portfolio（杉浦健太郎 パーソナルポートフォリオサイト）
- **GitHubリポジトリ**: https://github.com/kentaro-sk/kentaro-sk.github.io
  （**常時Public運用（2026-09-20〜）**: GitHubのBranch protection ruleはPrivateリポジトリだと有料プランが
  必要なため、当初は「作業中だけPublic化し、終わったらPrivateへ戻す」暫定運用（2026-09-17〜）にしていたが、
  2026-09-20に撤回し、常時Publicにした。

  - **Privateに戻さない。** 無料プランではPrivateリポジトリでGitHub Pagesを公開できず、**Private化すると
    Pagesサイトの設定自体が削除されて本番サイトが落ちる**（2026-09-17に判明）。Private化が必要になった
    場合は、実行前に必ずユーザーへ確認する。
  - 常時Publicなので、コミット・コミットメッセージ・PR・ファイルのすべてが常に世界へ公開されているものとして
    扱う。機密情報・シークレットを混入させない（gitleaksとフックが一部を機械的に防ぐが、最終責任は書く側にある）。

  なお、初回Public化前（2026-09-17）にGit履歴に残っていた不適切な記述（機密情報にあたる
  文言）は`git-filter-repo`で削除済み〈全ブランチ・強制push済み〉）
- **本番URL**: https://kentaro-sk.github.io
- **ブランチ戦略**: `main` への直接pushはGitHub Branch protection ruleで禁止（2026-09-17〜）。
  作業ブランチ→Pull Request作成→CI通過を確認→マージ、という流れに統一する
  （個人サイトではあるが、CIによる機械チェックを本当にデプロイ前のゲートにするため）。
  保護ルールの内容: CIジョブ`check`の成功が必須ステータスチェック／PR必須（レビュー承認数0で可）／
  強制push・ブランチ削除は禁止。`enforce_admins`はfalseにしており、リポジトリ管理者（＝自分自身）は
  緊急時に保護ルールをバイパスして直接pushできる状態を残しているが、これは
  （**⚠️2026-10-21判明**: GitHub API確認の結果、この保護ルール自体がリポジトリ上から失われていた
  （原因未調査）。復元が済むまでは、必須チェック（CIジョブ`check`）はPRの見た目上のステータスに
  すぎず、マージ時の人の確認が実質的な唯一のゲートになっている点に注意する）、これは
  「通常のマージ確認よりさらに慎重な操作」（後述）として扱い、日常的なマージ経路には使わない。

---

## Git 自動化ルール（このプロジェクント限定）

> **このプロジェクトでは、作業ブランチの作成・コミット・push・PR作成・CI結果の確認までを
> Claude が自動で行う。ユーザーへの個別確認は不要。**
> **ただし、PRを `main` に実際にマージする（＝本番に反映する）前には、必ずユーザーに
> 最終確認を取る**（2026-09-17変更。理由: PR必須化によりmainへの直接pushはできなくなった
> ため、「本番に影響する操作」は push ではなく merge に一本化された）。下記の安全条件も
> 必ず守ること。

### 自動で行う作業（ユーザー確認不要）

以下の条件を**すべて満たす**ときに、作業ブランチの作成からPR作成・CI結果の確認までを
自動で行う：

| 条件 | 詳細 |
|------|------|
| ✅ 作業単位が完結している | 1つの機能追加・バグ修正・コンテンツ更新が完了した時点 |
| ✅ HTMLが構文的に壊れていない | タグの開閉が正しい・ページが表示可能な状態 |
| ✅ 変更ファイルが意図した範囲内 | 無関係なファイルを巻き込んでいない |
| ✅ 秘密情報が含まれていない | APIキー・パスワード等がコードに混入していない |

```powershell
# ステップ1: 変更内容を確認（差分チェック）
git diff
git status

# ステップ2: 作業ブランチを作成（例: work/2026-09-17-lighthouse-ci のように
# 日付+内容がわかる kebab-case。main上で直接作業していた場合はここで分岐する）
git checkout -b work/<日付>-<内容>

# ステップ3: 変更ファイルをステージング（関連ファイルのみ）
git add <変更したファイル>

# ステップ4: 日本語コミットメッセージでコミット
git commit -m "種別: 変更内容の要約（日本語）"

# ステップ5: 作業ブランチをpush（mainではないため本番に影響しない。確認不要）
git push origin work/<日付>-<内容>

# ステップ6: Pull Requestを作成
gh pr create --title "種別: 変更内容の要約（日本語）" --body "変更内容の詳細"

# ステップ7: CIの結果を確認（数分かかることがある）
gh pr checks --watch
```

### コミットメッセージ・PRタイトルのルール

親 `AGENTS.md` のルールに従い、日本語で記述する：

```
feat: プロフィールページに研究テーマを追加
fix: スマホ表示でメニューが崩れる問題を修正
docs: README に開発手順を追記
chore: .gitignore に一時ファイルを追加
```

### マージ前の確認（必須）

CIの結果を確認したら、`gh pr merge` を実行する **前に** 必ず以下をユーザーに提示し、
明示的な承認（「OK」「マージして」等）を得てから実行する。承認を得るまでマージしない。

```
📋 マージ確認
　マージするブランチ: work/2026-09-17-lighthouse-ci → main
　PR: feat: Lighthouse CIを追加 (#12) https://github.com/kentaro-sk/kentaro-sk.github.io/pull/12
　作業単位の内容: Lighthouse CIによるパフォーマンス/SEOスコア計測を追加
　CI結果: ✅ 必須チェック(check)は成功 / ⚠ 警告2件（下記参照）
　　- 画像サイズ超過: images/travel/travel-world-map.png (2.61MB)
　　- アクセシビリティ: index.htmlでコントラスト比不足14件
このままマージしてよいですか？
```

- 「マージするブランチ」: 作業ブランチ名とマージ先（常に`main`）
- 「作業単位の内容」: PRのタイトル・概要
- 「CI結果」: 必須チェックの成否に加え、**警告（後述の「CI警告の報告義務」）は
  ビルドが成功していても必ず一覧で提示する**

### 例外: Dependabotの修正PRは条件付きで自動マージする（2026-10-21決定）

「維持運用の人間側の工数を減らす」ためにユーザーが承認した、上記「マージ前の確認」の
唯一の例外。`.github/workflows/dependabot-auto-merge.yml` が、**以下をすべて満たすPRに限り**、
Claudeを介さずGitHub Actions自身がmainへマージする：

- PRの作者が `dependabot[bot]` であること
- このリポジトリに本番用の `dependencies`（npm）が存在しないこと（このサイトは静的サイトで
  本番依存を持たない前提。将来この前提が崩れたら自動的に対象外になる、という安全装置）
- バージョン更新がmajorではないこと（patch/minorのみ）
- 必須チェック（`ci.yml`＝「サイトの静的チェック」）が成功していること

対象外（major更新・本番依存が増えた場合）は、これまでどおりClaudeが確認してユーザーの承認を
得る通常経路に戻る。この例外はDependabotが作ったPRのみに適用され、Claude自身が作ったPRや
人間が作ったPRには一切適用されない。

### 通常のマージ確認よりさらに慎重な操作（自動実行しない）

以下の操作は、上記「マージ前の確認」の簡易な「OK」だけでは実行せず、
操作内容そのもののリスクを個別に説明したうえで、必ずユーザーに確認する：

- `git push --force`（強制プッシュ）
- `git reset --hard`（変更の完全破棄）
- ファイルの削除（`git rm` や OS上のファイル削除）
- ブランチ保護ルールの変更・無効化
- admin権限によるCIチェックのバイパスマージ（`gh pr merge --admin`等）

### 作業完了後の報告フォーマット

**PR作成・CI確認完了時**（マージ確認を求めるタイミングで）、上記「マージ前の確認」の
フォーマットで報告する。

**ユーザーの承認を得てマージが完了したら**、以下の形式で報告する：

```
✅ マージ完了
　マージしたブランチ: work/2026-09-17-lighthouse-ci → main
　本番反映: https://kentaro-sk.github.io（数秒〜1分で反映）
```

### CI警告の報告義務

`.github/workflows/ci.yml` のチェックのうち、画像サイズ・アクセシビリティ・Lighthouseスコアは
**意図的に警告のみ**（ビルドを失敗させない）にしている（後述）。これはCIを形骸化させない
ための設計だが、裏を返すと「ビルドが成功（緑）していても実は警告が出ている」状態が
気づかれずに放置されるリスクがある。

**そのためClaudeは、CIの実行結果を確認した際（マージ確認時に限らず、GitHub Actionsの
ログや `gh pr checks` / `gh run view --log` 等を確認したとき）、警告が1件でも出ていれば、
たとえジョブ自体が成功していても、その内容を必ずユーザーに報告すること。** 黙って見なかった
ことにしてはならない。

### CI/CD による自動検証（`.github/workflows/ci.yml`）

`main` へのマージは GitHub Pages にそのまま反映されるため、Claude の目視確認だけに
頼らず、Pull Request作成時に GitHub Actions が機械的にチェックする（`pull_request`
トリガーで実行され、Branch protection ruleにより必須チェックとしてマージをブロックする）：

**ビルドを失敗させる（マージをブロックする）チェック**
- HTML構文チェック（`html-validate`）
- リンク切れ・画像パス切れチェック（`linkinator`）
- CSS構文チェック（`stylelint`）
- 単体テスト・複合テスト（`npm test`。`tests/` 配下。詳細は `docs/sdd-agents.md` の「テストの仕組み」）
- シークレットスキャン（`gitleaks`・Git履歴全体。CI最初のステップ。公開リポジトリで鍵が漏れると即事故のため必須扱い。
  編集時は `.claude/hooks/secret-scan-guard.js` が書き込み前にブロックする）

**警告のみ（マージはブロックしないが、上記「CI警告の報告義務」により必ず報告する）**
- 画像サイズチェック（1MB超、`scripts/check-image-sizes.mjs`）
- アクセシビリティチェック（WCAG2AA、`pa11y`、`scripts/check-accessibility.mjs`）
- Lighthouse CI（パフォーマンス/SEO等のスコア、`lighthouserc.json`で`"warn"`設定）

チェック内容を追加・強化したい場合は `.github/workflows/ci.yml` と `package.json` の
devDependencies を編集する。

### 維持運用の自動化（2026-10-21導入）

人間側の維持運用工数を減らすため、以下を導入している：

- **`.github/dependabot.yml`**: npmとgithub-actionsの両エコシステムについて、週次でバージョン更新PRを
  まとめて作成（grouping）。脆弱性対応だけでなく、通常のバージョン更新（`html-validate`等のマイナー
  更新、`actions/checkout`等GitHub Actions自体の更新）も定期的に提案されるようになる。
  Dependabot security updates（脆弱性が見つかったときだけ動く機能。リポジトリ設定側で別途有効化
  済み・2026-09-19決定）とは別物。
- **`.github/workflows/dependabot-auto-merge.yml`**: 上記「Dependabotの修正PRは条件付きで自動マージ
  する」の実装。`pull_request` ではなく `workflow_run`（ci.yml完了後）をトリガーにしているのは、
  このワークフロー自身がPRの必須チェックになって自分自身の完了を待つデッドロックを避けるため。
- **`.github/workflows/codeql.yml`**: GitHub標準の静的解析（CodeQL、JavaScript対象）。バックエンドの
  ない静的サイトのため効果は限定的だが無料・低コストなので導入。毎PRではなく、main反映後と週次のみ
  （PRをブロックする必須チェックにはしない）。
- **`.github/workflows/actionlint.yml`**: `.github/workflows/*.yml` 自体の構文・権限設定ミスを検出する
  （2024年以降普及した、ワークフロー定義自体へのセキュリティ診断）。ワークフローファイルを変更した
  ときだけ実行。
- **`.github/workflows/scheduled-health-check.yml`**: 本番URL（`https://kentaro-sk.github.io`）に対して
  週次で (1)リンクチェック (2)HTTPの到達性（簡易アップタイム監視。外部サービスへの登録不要）
  (3)TLS証明書の残り有効期間 を確認し、問題が見つかったときだけGitHub Issueを自動作成（既存Issue
  があれば追記、解消していれば自動クローズ）する。これまでのlinkinatorはPR作成時にしか動かないため、
  「変更していない期間に外部サイトがリンク切れになった」「サイト自体が落ちた」等の劣化を検知できない
  穴を埋める。Lighthouse（パフォーマンス）の定期実行は、本番URLへの向け直しに追加設定が要るため
  今回は見送り、将来の拡張候補として残す。
- **`.github/workflows/sbom.yml`**: main反映のたびにSBOM（SPDX形式）を生成し、Actionsのアーティファクト
  として保存する（`anchore/sbom-action`）。緊急性は低いが無料・低コストな透明性の取り組みとして導入。

### 今回あえて導入しなかったもの（見送りの理由）

- **Renovate**: Dependabot（上記）と役割が重複し、両方を入れると同じ依存関係に対して別々のPRが
  競合して立つ。依存の量が少ないこのリポジトリではDependabotで十分なため、導入しない。
- **Prettierによる自動整形**: このプロジェクトはインラインstyle許容・box-shadow/border-radiusの
  独自規約（本ファイル後述の「コーディング規約」）を持ち、Prettierの既定の整形はこれらと衝突し、
  既存ファイル全体に見た目に関係しない大量の差分を生む。「既存の見た目を変えない」という方針
  （DESIGN.md）と相性が悪いため見送る。
- **ビジュアルリグレッションの定期監視**（`visual-check.mjs`の定期実行＋スクショ差分）: 差分判定の
  仕組み（基準画像の保管・比較ライブラリ導入）を作る実装コストが、得られる効果（デザインの
  意図的な変更まで「差分」として誤検知し、人が毎回判別する必要がある）に対して大きいと判断し、
  当面は見送る。将来、基準画像との差分を自動判定する仕組みが固まったら再検討する。

補足:
- `html-validate` の標準ルール（`html-validate:recommended`）はこのプロジェクトのコーディング
  規約（インラインstyle許容・`<x-dc>` `<helmet>` 等の独自タグ使用）と衝突するため、
  `.htmlvalidate.cjs` でスタイル/アクセシビリティ上の好みに関するルールのみをoffにし、
  タグの閉じ忘れ等の本当の構文崩れを検知するルールは有効なまま残している。
- `linkinator` は `{{ item.href }}` のようなDCランタイムのテンプレート構文（クライアント側JSで
  実際のURLに置換される）を「壊れたリンク」と誤検知するため、`--skip %7B%7B` で除外している
  （`%7B%7B` は `{{` のURLエンコード形）。
- `linkinator` は、外部サイトへの**接続失敗（status 0）**と 429（レート制限）を「警告」扱いにしている（`--status-code 0:warn --status-code 429:warn`）。GitHubのランナーから外部サイト（`robomech.org` 等）へ接続できず、必須チェックが赤くなる事象が繰り返し発生したため（2026-09-19）。内部リンクや画像パスの404などの本当のリンク切れは、引き続きビルドを失敗させる。警告になった外部リンクは「CI警告の報告義務」の対象なので、`curl` で実際に到達できるかを確認し、恒常的に不通なら修正を提案する。
- `stylelint` は書式の好みではなく `stylelint-config-recommended`（本当に壊れている可能性が
  高いものだけ）を採用。`no-descending-specificity` は既存CSSの並び順を変えるリスクの方が
  大きいため、見た目維持を優先しoffにしている（詳細は`.stylelintrc.cjs`のコメント参照）。
- 画像サイズ・アクセシビリティ・Lighthouseを警告のみにしているのは、いずれも「機械的に
  安全に直せない」問題（画質劣化のリスクがある圧縮、配色というデザイン判断、スコアの
  変動幅）のため。ビルドを止めると常に赤信号になって形骸化するリスクの方が高いと判断した。
- Lighthouse CIの依存パッケージ(`@lhci/cli`)にはdevDependencies限定の既知の脆弱性
  （ローカルでのアーカイブ展開時のパストラバーサル系）があるが、本番サイトには含まれず、
  信頼できるCI環境内でのみ実行するためリスクは低いと判断し、承知のうえで導入している。
- Lighthouse CIはWindows環境ではchrome-launcherの一時フォルダ削除処理でOS固有のエラーが
  発生し、ローカル実行で正しく完了しないことを確認済み（2026-09-16）。GitHub Actions
  (Ubuntu)側では問題なく動く想定だが、閾値は実測前の仮設定であることに注意。

---

## 開発の進め方（仕様駆動・sddエージェント）（2026-12-03〜）

> **機能の追加・変更・不具合修正は、原則として `.claude/agents/sdd-*.md`（11体）を使い、
> `docs/sdd-agents.md` の流れに則って進める。**

1. 仕様づくり: 要件（sdd-requirements-writer）→ 設計（sdd-design-writer）→ タスク分解（sdd-task-planner）と
   テスト設計（sdd-test-designer）。各段階で sdd-spec-reviewer がレビューし、**オーナーの承認を得てから次へ進む**。
   生成物は `docs/specs/<機能>/` に置く。
2. 実装（1タスクずつ）: テスト担当（sdd-unit-tester / sdd-integration-tester）が先にテストを書いて失敗を確認 →
   sdd-implementer がテストを通す（テストは書き換えない）→ sdd-task-reviewer が検証（失敗が続けば sdd-debugger）→
   メインが日本語でコミット。
3. 仕上げ: sdd-feature-validator が全体検証と仕様ずれ点検 → ずれは該当の writer が仕様書へ反映 → PR → オーナーの確認後にマージ。

決まりごと:
- `spec.json` の承認フラグを変えてよいのは、オーナーの承認を受けたメインだけ。`-y`・`--auto`・`kiro-spec-quick`・
  `kiro-spec-batch`・`kiro-impl` の自動ループは使わない。
- テストは `tests/`（`npm test` = 単体 `test:unit` ＋ 複合 `test:integration`）。外部サービスへは実際に送らない。

省略してよい場合（その場合はPR本文に「sdd省略: 理由」を1行書く）:
- 振る舞いを変えない小さな修正（文言・誤字・画像の差し替え・ドキュメントのみの変更など）
- 本番障害などの緊急修正（後から仕様とテストを追いつかせる）

---

## このプロジェクト固有のコーディング規約

### デザイン（見た目・UIを変更するときは必ず先に `DESIGN.md` を読む）
- **`index.html`・`css/site.css`・`pages/*.html` の見た目（色・書体・余白・角丸・影・レイアウト・
  コンポーネント）を追加・変更するときは、編集前に必ず `DESIGN.md` を読み、その方針に従う。**
  `DESIGN.md` がこのサイトのデザインの正本であり、下記のCSS規約はその要約にすぎない。
  食い違う場合は `DESIGN.md` を優先する。
- サイト全体の方針は「Apple風のおしゃれでシンプルなデザイン」（HOMEだけ明朝を維持）。
  新しい見た目を決めたとき・方針を変えたときは、実装と同じ作業の中で `DESIGN.md` も更新して
  実装と食い違わせない（進捗の記述・トークン・コンポーネント・例外）。
- 文言だけの変更など、見た目に関わらない編集では参照は不要。

### HTML
- インデントはスペース2文字
- 属性値は必ずダブルクォートで囲む（`class="foo"` ○ / `class='foo'` ×）
- 文字コードは `utf-8` を維持する
- 外部ライブラリは既存の CDN バージョンを維持する（勝手にアップデートしない）

### CSS
- 共通スタイルは単一の `css/site.css` に追記する（ページ別の `stylesheet.css` は存在しない）
- インラインスタイル（`style="..."` 属性）は基本的に許容する。同一の style 値が
  3箇所以上で重複した場合のみ、意味のあるクラス名に切り出して `css/site.css` に定義する
  （2箇所以下の重複はインラインのまま維持してよい）
- **エレベーション（box-shadow）はhover主導にする**: カード・ボタンは静止時shadowなし
  （1px hairline borderのみ）とし、hoverしたときだけ`translateY`＋2層box-shadowを
  立ち上げる。常時shadowを付けない（詳細は`DESIGN.md`の「Elevation & Depth」参照）。
- **border-radiusは少数の文法に統一する**: カードは角丸0px、主要CTAボタン・バッジは
  pill（999px）、「現在地・アイコン・円形トリミング」は50%（円形）。カードで10px/16pxの
  角丸を使う場合も既存の3段階（0/10/16px）の枠内に収める（詳細は`DESIGN.md`の「Shapes」参照）。

### JavaScript
- `js/support.js`・`js/particle-field.js`・`js/flow-cycle.js`・`js/journey-scene.js`・
  `js/dream-city.js` はいずれも手書きファイルであり、直接編集してよい
  （`js/support.js` は過去に `dc-runtime` という独自ビルドツールの生成物として運用されていたが、
  `dc-runtime` 自体がリポジトリに存在しないことが2026-09-16に判明し、手書きファイル運用に統一した）
- `var` ではなく `const` / `let` を使用する
- すべての関数・処理ブロックに日本語コメントを付ける（親 AGENTS.md のルール厳守）
