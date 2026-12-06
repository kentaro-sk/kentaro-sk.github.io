# 仕様駆動開発のサブエージェント（sdd-*）

`.claude/skills/kiro-*`（cc-sdd v3.1.0）を使う11体のサブエージェントの使い分け。定義は `.claude/agents/sdd-*.md`。
構成はC案（細分8体）を2026-12-02にオーナーが選択し、2026-12-03にテスト担当3体を追加。
**このリポジトリの開発は、原則この流れで行う**（`CLAUDE.md` の「開発の進め方」）。

## 11体の一覧

| エージェント | 役割 | 主なスキル | 書き込み | モデル |
|---|---|---|---|---|
| sdd-requirements-writer | 要件（EARS）を書く・直す | kiro-spec-requirements | `docs/specs/<機能>/requirements.md` | opus |
| sdd-design-writer | 設計を書く・直す | kiro-spec-design | `design.md`・`research.md` | opus |
| sdd-task-planner | タスクに分解する | kiro-spec-tasks | `tasks.md` | opus |
| sdd-spec-reviewer | 承認前の仕様を疑う | kiro-validate-design / -gap / spec-status | なし | opus |
| sdd-test-designer | 単体・複合テストを設計する | （要件・設計から） | `test-design.md` | opus |
| sdd-unit-tester | 単体テストを書いて実行する | node:test + tests/helpers | `tests/unit/`・`tests/fixtures/` | sonnet |
| sdd-integration-tester | 複合テストを書いて実行する | node:test + tests/helpers | `tests/integration/` | sonnet |
| sdd-implementer | 1タスクを実装する（テストを通す） | kiro-impl の実装役テンプレート, portfolio-visual-check, uiux-standards | タスクの `_Boundary:_` 内 | sonnet |
| sdd-task-reviewer | 1タスクを検証する | kiro-review / kiro-verify-completion | なし | opus |
| sdd-debugger | 失敗の原因を調べる | kiro-debug | なし | opus |
| sdd-feature-validator | 機能全体の GO 判定と仕様ずれ点検 | kiro-validate-impl / -gap | なし | opus |

## メイン（呼び出す側）だけが行うこと
- オーナーとの対話: kiro-steering、kiro-discovery、kiro-spec-init の聞き取り。各エージェントが返した「不明点」をオーナーに聞く。
- 承認: オーナーの「承認」を受けて `spec.json` の `approvals.*.approved` を true にする。エージェントは承認フラグを変えない。
- 進行: 1タスクずつ tester（テストを先に書いてREDを確認）→ implementer → task-reviewer → （失敗時）debugger の順に呼ぶ。
- コミット: 1タスク1コミット、日本語メッセージ（kiro-impl の英語形式は使わない）。`tasks.md` のチェックもメインが付ける。
- push・PR・マージ: `CLAUDE.md` の手順どおり。マージはオーナーの最終確認後。

## 流れ
1. 仕様づくり（段階ごと）: メインが聞き取り → requirements-writer → spec-reviewer → **オーナー承認** → design-writer → spec-reviewer → **オーナー承認** → task-planner と test-designer（並行）→ spec-reviewer → **オーナー承認**（タスクとテスト設計）
2. 実装（タスクごと）: unit-tester / integration-tester がそのタスクのテストを先に書き、失敗（RED）を確認 → implementer がテストを通す（GREEN。テストは書き換えない）→ task-reviewer。REJECTED は2回まで差し戻し、3回目または BLOCKED は debugger。`STOP_FOR_HUMAN` ならオーナーへ。
3. 仕上げ（機能ごと）: feature-validator → 仕様ずれがあれば該当 writer が仕様書を更新 → PR → **オーナー確認**

## 並列にしてよい所
- 別々の機能の仕様づくり（書くフォルダが分かれる）
- 仕様づくりの最後: task-planner と test-designer（どちらも承認済みの要件・設計だけを読む）
- テストを書く段階: unit-tester と integration-tester（書くフォルダが分かれる）
- 実装後の検証: task-reviewer と、見た目のタスクなら mobile-responsive-reviewer・pc-layout-reviewer を同時に
- 読むだけのエージェント（spec-reviewer・feature-validator）を機能ごとに同時に
- 実装は原則1つずつ。`index.html`・`css/site.css` に変更が集まり衝突しやすいため。触るファイルが完全に分かれる `(P)` タスクだけ、別の作業ツリーで並列にしてよい。

## 使わないもの
`-y`・`--auto`・kiro-spec-quick・kiro-spec-batch・kiro-impl の自動ループ（承認とコミットを自動で進めるため）。エージェントからの WebSearch / WebFetch も使わない（外部調査はメインがオーナーに断ってから）。

## テストの仕組み
- ランナー: Node 標準の `node:test`。ブラウザは pa11y の依存として入る puppeteer。新しい依存パッケージは無し。
- `npm run test:unit` → `tests/unit/*.test.mjs`（部品を `tests/fixtures/` の最小ページに切り出して確かめる）
- `npm run test:integration` → `tests/integration/*.test.mjs`（`index.html` 全体で、複数部品の組み合わせを確かめる）
- `npm test` → 両方。CI（`.github/workflows/ci.yml`）でも実行し、失敗したらマージできない。
- 共通の準備: `tests/helpers/browser.mjs` の `setup()` がローカルサーバとブラウザを起動し、`open(path, { mocks, viewport })` がページを開く。
    - 外部への通信は、ライブラリ配信元（CDN・Google Fonts）からの GET だけを通し、ほかは止める。お問い合わせ（Web3Forms）などは `mocks` で偽の応答を返し、送られた内容は `sent` で確かめる。
    - 画面の実行基盤（React）は CDN から読み込むため、CDN に届かない環境では複合テストが動かない（その場合は「環境要因で未実行」と扱う）。
- テスト名の先頭に `test-design.md` のテストID（`T-<要件番号>-<連番>`）を付ける。

## 調査役（skill-scout）との関係
`.claude/agents/skill-scout.md` は仕様駆動とは別枠の調査役（週1の予約実行）。`sdd-*` を呼ばず、`sdd-*` からも呼ばない。読んで報告するだけで、無料の情報源のみを使う。上の「エージェントからの WebSearch / WebFetch も使わない」は `sdd-*` の話で、調査役はその例外として WebSearch / WebFetch を持つ。採用が決まった後の導入・仕様化はメインがオーナー承認後に行う。
