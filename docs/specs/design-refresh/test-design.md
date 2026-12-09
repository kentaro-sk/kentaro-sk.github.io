# テスト設計書: design-refresh（HOMEの映画的な見せ方）

> **未承認ドラフト**（2026-12-06、sdd-test-designer 作成）。オーナーの承認前。sdd-spec-reviewer のレビューとオーナーの承認を経るまで、テストコードは書かない。`spec.json` の承認フラグはこの文書では変えていない。
> 元にした文書: `requirements.md`（承認済み。7.1・7.2は2026-12-06に「刷新前の中央値を下回らない」へ改訂済み）・`design.md`（承認済み）・`tasks.md`（テスト先行の欄つき）・`docs/sdd-agents.md`・`tests/helpers/browser.mjs`。
> 改訂（2026-12-06、sdd-spec-reviewer の指摘対応）: 要件14のテストを基準コミットとの自動比較（git の差分・ハッシュ・計算後スタイルの指紋JSON）に切り替えた（1.9）。`mobility-3d` のように `load` が終わらない画面の開き方・待ち方を決めた（1.8）。390px のテストはタスク4.4 に分け（ID末尾 `m`）、回帰ガードは「最初から通ることを確かめる」と明記した。
> 担当の割り当て: 単体は sdd-unit-tester（`tests/unit/`・`tests/fixtures/`）、複合は sdd-integration-tester（`tests/integration/`）。テスト名の先頭にテストID（`T-<要件番号>-<連番>`）を付ける。

## 1. この設計の読み方

### 1.1 レベル
- **単体**: 1つの部品（`js/home-cinema.js` の関数・カスタム要素 `particle-field` / `dream-city`）を `tests/fixtures/` の最小ページに切り出して確かめる。
- **複合**: `index.html` 全体を開き、ルーター・HOMEのマークアップ・CSS・判定（HomeMotionGate）・演出（HomeCinema）が組み合わさった振る舞いを確かめる。
- **手動**: 自動化できない・割に合わないもの。理由を1行添える。「手動（CI）」は、CIの計測結果を人が読んで判定するもの。

### 1.2 共通の言い方（各行で繰り返さないための略語）
| 略語 | 意味 |
|---|---|
| 両幅 | 1440×900（`open` の既定）と 390×844（`viewport: { width: 390, height: 844 }`） |
| 演出待ち | `page.waitForFunction` で、HOMEの `main[data-screen-label="HOME"]` の `data-home-motion` が `cinema` になるのを最大15秒待つ。ならなければ（GSAP が届かない環境）「環境要因で未実行」 |
| 落ち着き | スクロールのあと 800ms 待つ（`scrub: 0.3` の追従と余裕。`wait(800)`） |
| 章 / 層 | `[data-cine-chapter]` / `[data-cine-layer]`（design.md の CineChapters のマークアップ契約。属性名は固定） |
| 姿勢 | 層の `getComputedStyle(layer).transform` の行列から取り出した、拡大率・横移動・縦移動・Y軸回転（度）・Z軸回転・X軸回転 |
| HomeCinema のトリガー | `ScrollTrigger.getAll().filter(t => t.trigger && t.trigger.matches && t.trigger.matches('[data-cine-chapter]'))`（STORY のトリガーを数えない） |
| 静止 | `data-home-motion="static"` |
| 先頭位置 | HOMEを開いて `scrollTo(0,0)` した状態 |
| 12位置 | ページ先頭〜末尾を等間隔に12分割した位置（`--steps 12` と同じ） |
| 分身（ID末尾の `m`） | `T-x-y` と同じ検査を 390×844 で行う分身（例: T-1.4-1m）。**`m` なしのIDは 1440×900 だけ**を検査してタスク4.2 で書き、`m` つきは 390 のレイアウトが入るタスク4.4 で書く |

### 1.3 参照する定数・値（決め打ちしない）
- **7.5（フレームレート）と13.1（静止へ切り替える基準値）は未決。** テストは数値を書かず、`js/home-cinema.js` の先頭の名前つき定数を読んで使う（タスク6.4。design.md の FrameGuard）。名前は暫定で `LOW_FPS_THRESHOLD`（毎秒のコマ数）・`LOW_FPS_DURATION_MS`（継続時間）・`LOW_FPS_WARMUP_MS`（開始直後に数えない時間）。テスト側の取り方は、`js/home-cinema.js` の本文から `const <名前> = <数値>` を正規表現で読む（定数名が変わったらテストの取得部分1か所だけを直す）。決定値が出ても、テストの変更は不要。
- **7.5 の合否は自動テストにしない**（基準が未決）。値だけを `--fps` で測る手動項目（T-7.5-1）にした。
- **提案値（7.4・12.2〜12.4）**: テストファイルの先頭に `const LIMITS = { maxZoomRatioPerViewport: 2, maxYawDegPerViewport: 45, minChapterViewports: 0.8, transferBudgetMB: 1.5, particleFieldPx: { pc: 1_000_000, mobile: 500_000 } }` のように1か所にまとめ、「提案値（要件12.3・7.4・design.md 画素の上限）。オーナー確定時にここだけ直す」とコメントする。
- **基準コミット**: テストファイルの先頭に `const BASE_COMMIT = '43e79ef76e7dd3c8640e7c0f6290ac3cd755e6a1'`（`research.md` タスク1.4の記録。要件14の自動比較の基準。1.9）。
- **フェードの上限 `FADE_LIMIT_MS = 350`**: 要件6.2・13.5 は「0.3秒（300ms）以内」。350 は 300ms に、ヘッドレスでの `requestAnimationFrame` の間隔（約16.7ms×数コマ）と開始のずれの余裕 50ms を足した値で、**要件を緩めたものではない**。T-6.2-2・T-6.2-3 はこの定数を参照する（実測が300ms以下に収まるのが本来の狙いで、350を超えたら不合格）。
- **7.1・7.2（Lighthouse）** は決まった値（性能0.49以上、アクセシビリティ・ベストプラクティス・SEO各0.8以上、LCP約53.2秒以下、TBT515ms以下、CLS 0）だが、CIの Lighthouse 3回の中央値で判定するため、自動テストにせず手動（CI）の項目にした（T-7.1-1・T-7.2-1）。自動テストでは、HOME起因のレイアウトのずれ（CLS）だけを近似して確かめる（T-7.2-2）。

### 1.4 `tests/helpers/browser.mjs` でできること・できないこと
**できること**
- プロジェクト直下の静的配信、ヘッドレスブラウザの起動、`open(path, { mocks, viewport })`。
- `open` が返す `page` は puppeteer の `Page` そのもの。`page.emulateMediaFeatures`（「動きを減らす」）、`page.evaluate`、`page.keyboard`、`page.mouse`、`page.createCDPSession()`（CPUの絞りなど。手動確認用）、`page.reload()`、`page.goBack()` が使える。
- 外部への通信（127.0.0.1・data:・blob: 以外）は、ライブラリ配信元（jsdelivr・unpkg・Google Fonts・cdnjs）への GET だけ通し、それ以外は中断する。**mocks に合う通信は、ライブラリ配信元でも先に偽の応答を返す**（GSAP を404にして遮断できる）。偽の応答を返した通信は `sent`（url・method・body）に残る。
- ページ内のコンソールエラーとページエラーは `errors` に集まる。

**できないこと（テスト側で補う）**
- **ローカル（127.0.0.1）への通信は、常にそのまま通る。mocks で遮断・偽の応答にできない。** そのため `js/home-cinema.js` の読み込み失敗（T-1.6-2）と舞台画像の読み込み失敗（T-1.6-3）は、`env.browser.newPage()` と `env.baseUrl` から自前でページを開き、自前の `request` ハンドラで該当パスを `abort()` する（helper は変更しない。繰り返しが多ければ、メインが helper への追加を判断する）。
- `open` は `load` まで待って返るため、**読み込み前に評価するスクリプト（`evaluateOnNewDocument`）を差し込めない**。次のどちらかで補う: (a) HOMEとは別の画面（`index.html#profile`）で開き、上書きをしてからナビでHOMEへ移る（HOMEの `<main>` は表示のたびに新しく作られ、判定がやり直される）、(b) 自前でページを開く。データ節約・「描画機能なし」・保存領域の事前投入は (a)（事前投入は `sessionStorage.setItem` → `page.reload()` でもよい）。
- 読み込みの途中の時刻（`load` の前後）の観察は、`performance.getEntriesByType('resource' / 'navigation')` の `startTime` と `loadEventStart` の比較で行う。レイアウトのずれは `PerformanceObserver('layout-shift')` を、HOMEへ移る直前に仕掛けて読む。
- **`open` は `load` を待つ**ため、刷新前から `load` が終わらない `mobility-3d`（`#mobility` と `pages/mobility-3d.html`）では使えない。新しい補助 `openWithoutLoad` で開く（1.8）。
- `[home-cinema]` で始まるコンソール警告（`console.warn`）は `errors` に入らない。必要な複合テストは、`open` の後に `page.on('console')` を足して集める（演出の開始は `load` の後なので、ほとんどの警告を拾える）。
- 意図的に遮断した資源の「Failed to load resource」は、ブラウザがコンソールエラーとして出す。遮断したURLに由来するものは除いたうえで、それ以外のエラーが0であることを確かめる。
- CPUの絞り・実機のフレームレート・Lighthouse は helper の外（手動）。

### 1.5 実行環境の備考（重要）
- **画面の実行基盤（React）と GSAP は CDN から読み込む。CDN に届かないクラウド環境では、`index.html` を開く複合テストの大半と、GSAP を使う単体テスト（T-1.7-2・T-1.8-3・T-6.2-3・T-13.1-1〜5・T-13.4-2）が動かない（「環境要因で未実行」）。CIで確認する**（`docs/sdd-agents.md`）。
  - T-13.4-2 は、GSAP が無いと `mount` が「機能がない」とは別の理由（GSAP 欠如）で `false` を返し、確かめたい分岐に届かないため、GSAP が要る単体として扱う（CDN 不達なら未実行にする。通ったことにしない）。T-13.3-2 も `mount` と判定の実行が要るため CDN が要る。
  - CDN なしで動く（クラウドでも確かめられる）もの: 単体のうち `home-cinema.js` の純関数（T-1.1-4・T-1.2-2・T-12.3-1・T-12.3-2・T-12.4-1・T-12.5-1）、`particle-field`・`dream-city` の `still`（T-2.2-2・T-2.2-3・T-7.5-3）。ファイルと git だけを読む複合テスト（T-4.2-1・T-4.3-1・T-4.3-2・T-7.4-1・T-7.8-1・T-7.9-1・T-9.2-1・T-9.3-1・T-10.2-1・T-11.1-1・T-11.2-1・T-13.3-1・T-14.1-2・T-14.1-3・T-14.2-2・T-15.2-1）。CSS だけを空のページに入れる T-14.1-1。静的な `<head>` を読むだけの T-4.1-1・T-4.1-2・T-4.5-1・T-7.7-1（CDN が不達でも `open` は `load` まで進むため読める。React の描画に頼る値は読まない）。
- 複合テストは `--test-concurrency=1` で直列に動く。1ファイルに詰め込みすぎず、スクロール連動のテストは `describe` 単位でブラウザを共有し、`落ち着き` の待ち時間を足し込んでも1ファイルが数十秒に収まるようにする。
- 「刷新前から出ていた問題（はみ出し・コンソールエラー）」は、タスク1.4が `research.md` に残す。該当があれば、テストの除外リストに理由つきで書く（黙って落とさない）。
- 外部サービスへは実際に送らない。お問い合わせの送信先 `https://api.web3forms.com/submit` は `mocks` で成功・失敗（500）・通信エラー（接続中断）の偽の応答を返す。

### 1.6 新しく必要な fixture・mock
| 名前 | 置き場所 | 用途 |
|---|---|---|
| `home-cinema.html` | `tests/fixtures/` | `js/home-cinema.js` を読み、章・舞台・層だけの最小のマークアップを置く。GSAP / ScrollTrigger は index.html と同じ版（3.12.5）を同じ CDN から読む（テスト用なので integrity は付けなくてよい）。純関数の単体ではGSAPなしでも開ける |
| `particle-field.html` | `tests/fixtures/` | `particle-field` を、変形（`transform: scale`）をかけた親の中と、かけない親の中に1つずつ置く。`requestAnimationFrame` の登録回数を数える小さなスクリプトを、要素の読み込みより前に入れる |
| `dream-city.html` | `tests/fixtures/` | `dream-city`（`cycle="6"` で時間帯の切替を速くする）を `still` あり・なしで1つずつ置く |
| 低fps模擬 | テストの中 | `window.requestAnimationFrame` を `setTimeout(cb(performance.now()), 1000 / fps)` に差し替え、コマ数を模擬する（fixture の先頭の小さなスクリプト。`document.hidden` の上書きも同じ場所） |
| `web3forms` の偽応答 | テストの中（mocks） | `match: (u) => u.startsWith('https://api.web3forms.com/')`。成功は `{ success: true }`、失敗は `status: 500`、通信エラーは別の `match` で abort する自前ページ |
| ローカル遮断つきの自前ページ | テストの中 | `env.browser.newPage()` + `request` ハンドラ。`home-cinema.js`・舞台画像の遮断用（1.4 参照） |
| `openWithoutLoad` | `tests/helpers/open-no-load.mjs`（新規。既存の `browser.mjs` は変えない） | `load` が終わらない画面（mobility-3d）を開く補助。1.8 |
| `fingerprint.mjs` | `tests/helpers/fingerprint.mjs`（新規） | 計算後スタイルと位置の指紋を集める `collectFingerprint(page)` と、比べる `compareFingerprint(base, now)`。1.9 |
| `non-home-fingerprint.json` | `tests/fixtures/`（新規。基準コミットの木から1回作ってコミット） | HOME以外16画面×2幅の指紋の基準。サイズ上限の目安 1.5MB。1.9 |

### 1.7 対象を決めたいくつかの前提（不明点は「8. 不明点」にまとめた）
- `js/home-cinema.js` の外部への公開は `window.HomeCinema`（`mount`・`unmount`）だけと設計されている。純関数 `poseAt`・`validatePath` と章ごとの道筋の表を単体テストが呼べるよう、**`window.HomeCinema.poseAt`・`.validatePath`・`.chapters` を読み取り専用で公開してよい前提**で書く（既定は許可。設計への明記はメインが sdd-design-writer に依頼する。タスク6.1で確定。名前が違えばテストの取得部分だけを直す）。公開するのは読み取りだけで、状態を変える入口は増やさない。
- HOMEの「文字の下地」の要素は、各章の本文 `[data-cine-steps]` の中で、見出しと段落を含む最も外側の背景つき要素を指す（タスク4.2）。

### 1.8 `load` が終わらない画面（mobility-3d）の開き方と待ち方
- 事実: `mobility-3d` は刷新前から `load` が終わらない（`research.md` タスク1.4の記録: 30秒で打ち切り。CI の pa11y も同じページで60秒の打ち切り）。`index.html#mobility` もこのページを埋め込むため、`open`（`load` を待つ）ではタイムアウトする。**刷新で起きた不具合ではない**ので、テストの失敗にしない。
- 対象のテスト（`mobility` を開くもの）: T-3.2-1・T-4.4-1・T-8.1-1・T-8.1-1m・T-8.2-1・T-14.1/T-14.3-1（指紋）・T-14.2-1。
- 開き方: `openWithoutLoad(env, path, { viewport })`（新規 `tests/helpers/open-no-load.mjs`）。中身は、(1) `env.browser.newPage()` と `setViewport`、(2) `errors` と同じ形でコンソールエラー・ページエラーを `page.on('console' / 'pageerror')` で集める、(3) `page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 })`、(4) 表示の待ち、(5) 固定の落ち着き待ち、(6) 呼び出し側が検査したあと `page.close()`。
- **待ち方（`load` を待たない）**: `waitUntil: 'load'`・`'networkidle0'`・`page.waitForNavigation()` を使わない。(4) 表示の待ち: `index.html#<hash>` は `page.waitForSelector('main[data-screen-label="<ラベル>"]', { timeout: 15000 })`、`pages/*.html` の直開きは `page.waitForFunction(() => document.body && document.body.children.length > 0, { timeout: 15000 })`。(5) 固定の落ち着き: `NO_LOAD_SETTLE_MS = 5000`（`load` を待たない代わりに、3Dの読み込みが始まり初期の描画が出るまでの余裕。テストファイルの先頭の定数）。テスト1件の `timeout` は 45 秒。
- **除外の方針**: (a) 待ち方だけを変え、検査の中身（はみ出し・エラー・指紋）は他の画面と同じ基準で行う。(b) この画面のコンソールエラーは、基準コミットの木で同じ手順で集めた一覧（指紋JSONの `knownErrors`）に含まれるものだけを許し、新しいエラーは許さない。(c) 横はみ出しは `scrollWidth ≤ clientWidth` のまま。基準コミットの時点で既にはみ出している場合に限り、基準の値以下を許す（`knownOverflow`、理由つき）。(d) `domcontentloaded` すら来ない場合は、刷新前から同じ可能性が高いので、落とさず `skip` と理由を出してメインへ報告する（黙って通さない）。

### 1.9 基準コミットとの自動比較（要件14）
要件14（HOME以外を変えない）は、見て確かめるのではなく、基準コミット `BASE_COMMIT` との次の3つの比較で自動判定する。
- **前提**: CI は `.github/workflows/ci.yml` の checkout が `fetch-depth: 0` で、`git cat-file -e <BASE_COMMIT>^{commit}` が通る。通らない環境（浅いクローン）は、`process.env.CI` が空なら「環境要因で未実行」（`skip` と理由）、`CI` が設定されていれば失敗にする（CI で黙って飛ばさない）。比較は作業ツリー（未コミットを含む）を対象にする。
- **(1) ファイルの同一性（git）**: `git diff --quiet BASE_COMMIT -- <パス>` の終了コードが0、かつ `git ls-files --others --exclude-standard -- <パス>` が空（新しいファイルが増えていない）。対象: `pages/`（T-14.2-2）、`sitemap.xml`・`robots.txt`・`images/og-image.jpg`（T-4.3-2）。
- **(2) `index.html` の切り出しとハッシュ**: `git show BASE_COMMIT:index.html` と現在の `index.html` を、同じ切り出し関数 `splitIndexHtml(text)` で、`head`（`<head>`〜`</head>`）、HOME の `<main data-screen-label="HOME">…</main>`、HOME以外の画面の `<main data-screen-label="…">…</main>` ひとつずつ、残り（ヘッダー・フッター・ルーター・`Component` ほか）に分ける。各ブロックの行頭の空白と改行を正規化して SHA-256 を取り、**HOME の `<main>` 以外はすべて一致**を求める（T-4.3-2 の `head`、T-14.1-3 の本体）。HOME の判定を呼び出す `Component` 内の最小の追加行（タスク5.1で確定）だけは、テストの `ALLOWED_INDEX_EDITS`（正規表現と理由つき）に書き、比較の前に両側から取り除く。許可リストが増えるときは設計の確認を要する。`<head>` に正当な変更が要るなら、設計に明記してからこのテストを更新する（現時点で変更予定なし）。構造が違えば切り出しの目印だけ直す。
- **(3) 計算後スタイルと位置の指紋（JSON）**: `tests/fixtures/non-home-fingerprint.json`（基準コミットの木から1回作ってコミット）と、現在の実行結果を比べる（T-14.3-1）。
  - 中身: `meta`（`baseCommit`・生成日・幅・`fontsLoaded`・puppeteer の版）と、`screens[<ラベル>][<1440|390>]` に、`elements`（主要要素の `k` = `main` からの `tag:nth-of-type` の連鎖の末尾4段＋`id`、`r` = 文書左上基準の `[x, y, w, h]` を整数に丸めた値、`s` = 計算後スタイル）、`count`（主要要素の総数）、`docHeight`、`knownErrors`（基準で出たコンソールエラーの一覧）。
  - 主要要素: `main` 自身、見出し、段落、リンク、ボタン、画像、フォーム部品、リスト項目、`section`・`article`・`figure`、`header`・`footer`・`nav`。画面ごとに文書の順で先頭250件まで（超えたぶんは `count` だけ比べる）。`canvas`・`svg`・`iframe`・`particle-field`・`dream-city`・`journey-scene` は箱の寸法だけを持ち、中身の子孫は入れない。
  - スタイル: `display`・`position`・`color`・`backgroundColor`・`fontFamily`・`fontSize`・`fontWeight`・`lineHeight`・`letterSpacing`・`margin`・`padding`・`borderRadius`・`border`（上辺）・`boxShadow`・`opacity`・`transform`・`zIndex`。無限に繰り返すアニメが掛かった要素は `opacity`・`transform` を比べない（時刻で変わるため）。
  - 集め方: 幅は 1440×900 と 390×844。画面を開き、`document.fonts.ready`、画面の高さずつ末尾まで下る→先頭へ戻る（スクロールで出る出現演出を終える）、`getAnimations()` のうち有限のものが `finished` になるまで最大5秒、さらに300ms待ってから集める。`mobility` は `openWithoutLoad`（1.8）。
  - 比べ方: スタイルは文字列の完全一致、位置は ±1px、`count` は一致、`docHeight` は ±2px。差があれば「画面・幅・`k`・項目・基準値・現在値」を先頭10件まで出す。`meta.fontsLoaded` が現在の実行環境と異なるときは、位置と `docHeight` の比較を外し、スタイルと `count` だけを比べて「一部未実行（書体の環境差）」と出す。
  - 作り方: `git worktree add <scratch> BASE_COMMIT`（またはそれと同じ内容の木）を、プロジェクト直下として helper で配信して、`collectFingerprint` で作る。**CI と同じく Google Fonts が読める環境で作る**のが望ましい（位置が書体に左右されるため）。
  - 指紋が見ないもの（`canvas`・3D・画像の絵柄・動き）は、T-14.3-2（手動の目視）で補う。
- **確かめ方（ガードが効くこと）**: (1)(2)(3) のテストは最初から通るもの（回帰ガード）なので、書いたら、`css/site.css` に `[data-screen-label="PROFILE"] h1 { color: red; }` のような1行を**一時的に**足して (3) が落ちること、`pages/` のどれかに空白を足して (1) が落ちること、を1回ずつ確かめて元に戻す（コミットしない）。

### 1.10 既知の除外（`KNOWN_ISSUES`）
刷新前から出ている問題は、テストファイルの先頭の `KNOWN_ISSUES` 1か所にまとめ、**各項目に `reason`（理由）を必須**にする（空なら、テスト自身が失敗する）。黙って落とさない。
| 対象 | 除外するもの | 理由 | 扱い |
|---|---|---|---|
| `#travel`・`pages/hobby-travel.html` | 国旗画像の配信元 `flagcdn.com` への読み込み失敗によるコンソールエラー（URL に `flagcdn.com` を含む `Failed to load resource`・`net::ERR_*`） | 刷新前から。検証環境（クラウド）から配信元へ接続できないため（`research.md` タスク1.4 ②）。サイトの不具合ではない | T-8.2-1・T-14.2-1 の `errors` からこのURL由来のものだけを除く。ほかのエラーは落とす。接続できる環境（CI）で出なければ、除外は何も除かない |
| `#mobility`・`pages/mobility-3d.html` | `load` が終わらないこと | 刷新前から（`research.md` タスク1.4 ①） | 除外ではなく待ち方で対処（1.8）。エラーは基準コミットの記録（`knownErrors`）に含まれるものだけ許す |
| そのほか | `research.md` タスク1.4 の記録に、はみ出し・エラーが残っていれば追記する | 記録のとおり | 記録がなければ追加しない（最初の実行の結果をメインに報告して決める） |


---

## 2. 要件ごとのテストケース

### 要件1: HOMEの映画的な見せ方（スクロール連動）

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考（fixture・mock） |
|---|---|---|---|---|---|---|
| T-1.1-1 | 1.1 | 複合 | 1440×900。HOMEを開き演出待ち | `prologue` の章の行程を3等分した位置（始・中・終）へ順にスクロールし、落ち着き後に `prologue` の depth が最大の層の拡大率を読む | 始＜中＜終と単調に増える（始は1。値は決め打ちせず、増えることだけ） | [6.2] GSAP が届かない環境は未実行 |
| T-1.1-2 | 1.1 | 複合 | 同上 | `intro`・`setback`・`vision` の各章で、章の行程の始・中・終に移り、depth 1 の層の姿勢を読む | 3つの章すべてで、中の姿勢が始の姿勢と異なり（拡大率・横移動・Y軸回転のどれかが変わる）、終は中と異なる | [6.2] 道筋の値は暫定なので「変わること」だけを確かめる |
| T-1.1-3 | 1.1 | 複合 | 390×844。演出待ち | T-1.1-1 と同じ操作を `prologue`・`intro`・`setback`・`vision` で行う | 4つの章で姿勢が段階的に変わる。`city` の層は変わらない（行程0で演出から除かれる。T-12.3-4 と対） | [6.2] |
| T-1.1-4 | 1.1・1.2 | 単体 | `home-cinema.html`（GSAPなしで可）。`chapters` の全章 | `poseAt(spec, p)` を p=0・1・200等分の標本で呼ぶ | p=0 は恒等姿勢（x=0・y=0・zoom=1・yaw=0）。p=1 は最後のキーと一致。隣り合う標本の各成分の差が、その章の最大変化量の10%以下（連続） | [6.1] 純関数。CDN 不要 |
| T-1.1-5 | 1.1 | 複合 | 1440×900。演出待ち。`intro` の途中までスクロール | `page.setViewport` で幅を1000→1440に変え、落ち着き後に、舞台と本文の矩形を読む | 舞台の高さが `innerHeight − 68`（±1px）のまま、本文と舞台の左右が一致して「ずれ」がない。トリガーの `end` が再計算されている（変更前の値と異なる、または章の高さが変わらないなら一致のまま・例外なし） | [6.3] 大きさの変化は最後の変化から200ms後に1回再計算（design.md）。待ちは落ち着き＋300ms |
| T-1.2-1 | 1.2 | 複合 | 1440×900。演出待ち | 位置Aへスクロール→落ち着き→姿勢Aを記録→位置B（A+2画面）へ→位置Aへ戻る→落ち着き→姿勢A'を記録（`intro`・`setback` の2章） | 姿勢A と A' が各成分で 0.001 以内に一致する | [6.2] |
| T-1.2-2 | 1.2・12.6 | 単体 | `home-cinema.html` | 同じ p で `poseAt` を、間に 500ms 待って2回呼ぶ。別の p を間に呼ぶ | 2回の結果が完全に一致する（時間・呼び出し履歴に依存しない） | [6.1] 純関数 |
| T-1.3-1 | 1.3 | 複合 | 1440×900。演出待ち | `intro` の中ほどへ `scrollTo` し、停止の時刻から 500ms 後と 900ms 後に姿勢を読む | 2つの姿勢が一致する（0.001以内）。停止から0.5秒以内に動きが止まっている | [6.2] `scrub: 0.3`。headless のタイマー揺れを見て 500ms 時点で既に一致していること |
| T-1.3-2 | 1.3・12.6 | 複合 | 同上。先頭位置で演出待ち後 | スクロールせずに 2秒間、100msおきに全層の姿勢を読む | すべて同じ（スクロールしていない間にカメラが動かない） | [6.2] |
| T-1.4-1 | 1.4 | 複合 | 1440×900（390 は T-1.4-1m）。HOMEを開く。静止（`prefers-reduced-motion: reduce` を模擬）と、演出（演出待ち）の2通り | 12位置それぞれで、`[data-cine-steps]` 内の `h1`・`h2`・`p`・`a`・`button` について、自身と祖先（`main` まで）の `opacity`・`visibility`・`display` を読み、矩形を読む | すべての文字・リンクが、`opacity` 1・可視・矩形が画面の幅の内側（横にはみ出さない）。演出が文字やリンクを覆い隠したままにならない（`works` の子要素は、画面に入った位置で `opacity` 1） | [4.2] 静止で書き、[6.2] で演出ありも通る。[7.2] で再実行 |
| T-1.4-1m | 1.4 | 複合 | 390×844。静止と演出の2通り | T-1.4-1 と同じ（12位置・`h1`〜`button`） | 同じ。加えて `city` の章は通常ブロックで、章の中の文字が `city` の舞台に覆われない | [4.4]（静止で書く）、演出ありは [6.2] で通る。[7.2] で再実行 |
| T-1.4-2 | 1.4・6.5 | 複合 | 1440×900（390 は T-1.4-2m）。HOMEを開く（静止で可） | 各章の本文の下地要素の `backgroundColor` のアルファを読む | 明るい章（`data-cine-tone="light"`）は、色がクリーム（255,253,245）でアルファ0.86以上。暗い章（`dark`）は、色が濃紺（7,11,22）でアルファ0.82以上 | [4.2] 提案値（design.md HomeCineStyles）。色は DESIGN.md の既存トークン |
| T-1.4-2m | 1.4・6.5 | 複合 | 390×844。HOMEを開く（静止で可） | T-1.4-2 と同じ | 同じ（色・アルファの下限は幅によらない） | [4.4] |
| T-1.4-3 | 1.4・1.5 | 複合 | 1440×900（390 は T-1.4-3m）。HOMEを開く | `[data-cine-steps]` の `pointer-events`・`position`・`z-index`、舞台の `z-index`、本文中の `a`・`button` の `pointer-events` を読む | 本文は `pointer-events: none`・`position: relative`・舞台より前面。本文中のリンクとボタンは `pointer-events: auto` | [4.2] マークアップ契約 |
| T-1.4-3m | 1.4・1.5 | 複合 | 390×844。HOMEを開く | T-1.4-3 と同じ | 同じ。`city` の章では本文が通常ブロックのため、`position`・`z-index` の検査は舞台あり章だけ | [4.4] |
| T-1.4-4 | 1.4 | 複合 | HOMEを開く（演出なしで可） | `main[data-screen-label="HOME"]` の直下の章を順に読む | 章IDが `prologue`・`intro`・`works`（`data-cine-rest`）・`setback`・`vision`・`city`・`contact`（`data-cine-rest`）の順。舞台あり章は `[data-cine-stage] > [data-cine-cam] > [data-cine-layer][data-depth]` の構造と `[data-cine-steps]` を持つ。`journey-scene` を含む層は `data-depth="0"`。`[data-home-motion]` の既定は `static`、`particle-field`・`dream-city` に `still` がある | [4.1] 属性名は固定の契約 |
| T-1.4-5 | 1.4 | 複合 | 1440×900（390 は T-1.4-5m）。HOMEを開き、`prologue` の途中までスクロール | 舞台の `position`・`top`・`height`・`overflow`・`overflow-x`、矩形を読む | `position: sticky`・`top` が68px・高さが `innerHeight − 68`（±1px）・はみ出しが切り抜かれる（`overflow` が `hidden` か `clip`） | [4.2] |
| T-1.4-5m | 1.4 | 複合 | 390×844。HOMEを開き、`prologue` の途中までスクロール | T-1.4-5 と同じ | 同じ（`position: sticky`・`top` 68px・高さ `innerHeight − 68`（±1px）・切り抜き）。`city` は除く（T-1.4-6） | [4.4] |
| T-1.4-6 | 1.4・8.3 | 複合 | 390×844。HOMEを開く | `city` の舞台の `position`・`aspect-ratio`（または幅÷高さ）、本文の `margin-top`・`min-height` を読む | 舞台は固定されない通常ブロックで幅÷高さが 1.5（3:2。±0.02）、本文の負のマージンと最小の長さがない | [4.4] |
| T-1.4-7 | 1.4 | 複合 | 1440×900。演出待ち。`works` の章へスクロール | 章の途中までスクロール前の `works` の子要素の `opacity` と、画面に入った後の `opacity`、`works` の子要素の矩形の `top`（スクロール位置を加えた絶対位置）を読む。続けて HOME→PROFILE へ移る | 画面外の子要素だけが `opacity` 0で始まり、画面に入ると 1になる。位置（絶対位置）は出現の前後で変わらない（`opacity` だけ）。HOMEを離れる／静止へ移ったときは途中の要素も 1に戻る | [6.3] 位置を動かさない（13.5） |
| T-1.5-1 | 1.5 | 複合 | 両幅。演出待ち（先頭位置） | ヘッダーナビの各入口（PROFILE・WORKS・STORY・GOAL・HOBBY・CONTACT のうち画面幅で見えるもの）と、活動カード3枚のリンクの中心点で `document.elementFromPoint` を読み、クリックする | 中心点の要素が、そのリンク自身かその子孫（上に何も被っていない）。クリックでハッシュが対応する画面（`#profile` など）へ変わる。演出を最後まで見る必要がない | [6.2]。カードは `scrollIntoView` で見える位置へ移してから確かめる。390はモバイルメニューを開いて確かめる |
| T-1.5-2 | 1.5 | 複合 | 1440×900。演出待ち | `intro` の中ほどへスクロールして、ヘッダーナビの `CONTACT` の中心点を `elementFromPoint` で読む | ナビ自身かその子孫（ヘッダーは `sticky` で舞台より前面） | [6.2] |
| T-1.5-3 | 1.5・1.4 | 複合 | HOMEを開く（演出なしで可）。期待値は、刷新前の `index.html` から取った一覧をテストに固定する | HOME内の見出し・段落・リンク（`href` または `onClick` の行き先）・`img`（`src`・`alt`）を文書の順に抜き出す | 刷新前と同じ内容・同じ順番（空白は正規化して比べる）。文言・リンク先・画像・`alt` が変わっていない | [4.1] 期待値は刷新前の現行値（タスク4.1の前に固定） |
| T-1.6-1 | 1.6 | 複合 | 両幅。`mocks` で GSAP の2つのURL（`gsap@3.12.5` を含む）に `status: 404` を返す | HOMEを開き、3秒待つ。全体をスクロールして12位置の本文を読む | `data-home-motion` が `static` のまま。見出し・本文・リンクが表示される。遮断した資源に由来するもの以外のコンソールエラーとページエラーが0。`[home-cinema]` の警告は出てよい | [5.2] |
| T-1.6-2 | 1.6 | 複合 | 自前ページで `/js/home-cinema.js` を `abort()`（ローカルのため mocks 不可） | HOMEを開き、3秒待つ | `static` のまま。見出し・本文・リンクが表示される。遮断したURL以外のエラーが0 | [5.2] 自前ページ（1.4） |
| T-1.6-3 | 1.6 | 複合 | 自前ページで、HOMEの舞台の `img`（`[data-cine-layer] img`）の `src` のパスを `abort()` | HOMEを開き、演出待ち（または3秒待つ） | 画像の失敗後、`static`（`load-failed`）になる。本文が表示され、画像の `alt` が代替表示として残る。遮断以外のエラーが0 | [6.3] 画像のパスはタスク4.1の後に確定 |
| T-1.6-4 | 1.6・8.2 | 複合 | 自前ページ。`gsap.to`（または `ScrollTrigger.create`）を、HOMEが始まる前に例外を投げる関数に差し替える（GSAP の `window` への代入を `Object.defineProperty` で捕まえて包む） | HOMEを開く | `static`（`error`）になり、本文が表示される。コンソールの**エラー**は0で、`[home-cinema]` の警告だけが出る。層の姿勢は恒等 | [6.2] 作りにくければ手動（HomeCinema内に try/catch がある確認）へ降ろす旨を報告 |
| T-1.7-1 | 1.7・3.3 | 複合 | 演出待ち | HOME→PROFILE へ移る。移った直後と1秒後に、`[data-cine-stage]`・`[data-cine-layer]`・HomeCinema のトリガーの数を読む。続けて WORKS・STORY・GOAL・CONTACT へ移って同様に読む | 他の画面ではどれも0。`particle-field`・`journey-scene` も DOM にない（HOMEの `<main>` ごと消える） | [6.2] |
| T-1.7-2 | 1.7・1.8 | 単体 | `home-cinema.html`（GSAPあり）。`mount` が true を返した状態 | `unmount()` を呼ぶ。もう一度 `unmount()` を呼ぶ | HomeCinema のトリガーが0。層の `transform`・`will-change` が空。`works` の出現演出途中の要素が `opacity` 1。2回目は何も起きない（冪等・例外なし） | [6.2] CDN 必要 |
| T-1.7-3 | 1.7・1.8 | 複合 | HOMEを開いた直後（`load` 後、演出が始まる前の時点を狙う）。`navigator.connection` は触らない | 開いてすぐ（200ms以内）にナビで PROFILE へ移り、3秒待つ | `home-cinema.js` が読み込まれない、または読み込まれても `mount` されず、HomeCinema のトリガーが0のまま。PROFILE表示中にコンソールエラーなし | [5.2] 待ち合わせの取り消し（`_homeIdle`・`_homeGsapWait`）。読み込みの有無は `performance.getEntriesByType('resource')` |
| T-1.8-1 | 1.8 | 複合 | 演出待ち | HOME→PROFILE→HOME→ブラウザの戻る（→HOMEの次のもう一度）の順に移り、そのつど演出待ち後に、HomeCinema のトリガー数・章あたりの `[data-cine-stage]` の数を読む | トリガー数が章の数以下で、増え続けない。舞台は章ごとに1つ。重複した `[data-cine-stage]` がない | [6.2] |
| T-1.8-2 | 1.8 | 複合 | 同上。HOMEへ戻った直後 | 先頭位置で全層の姿勢を読み、12位置へスクロールして戻る | 先頭位置の姿勢はすべて恒等。表示が崩れていない（T-1.4-1 の条件を満たす）。二重に動いていない（スクロール量に対する拡大率の変化が、初回の訪問と同じ） | [6.2] |
| T-1.8-3 | 1.8 | 単体 | `home-cinema.html` | `mount` を2回続けて呼ぶ（間に `unmount` を呼ばない） | トリガー数が章の数以下のまま（内部で先に片付けてから作り直す）。例外なし | [6.2] CDN 必要 |
| T-1.8-4 | 1.8 | 複合 | 演出待ち | 「動きを止める」を押す→もう一度押して再開、を3回繰り返す。そのつど演出待ち後にトリガー数を読む | 毎回、トリガー数が章の数以下 | [7.1] |

### 要件2: 動画を使わない・自動で動く表示

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-2.1-1 | 2.1 | 複合 | HOMEを開き、演出待ち（またはなし） | HOMEの `main` 内の `video` 要素の数と、`performance.getEntriesByType('resource')` の動画の拡張子（`.mp4`・`.webm`・`.mov`）の数を読む | どちらも0 | [4.1] |
| T-2.2-1 | 2.2 | 複合 | 両幅。HOMEを静止（`reduce` を模擬）と演出（演出待ち）の2通りで開く | HOMEの文書と、日本地図の `iframe`（同一オリジン）の文書の `document.getAnimations()` を読み、`running` で、無限に繰り返す、または1回の長さが5秒を超えるものを数える | 0件（スクロールと無関係に5秒を超えて動くCSSアニメがない） | [5.3] 点群・夢の街の描画は T-2.2-2・T-2.2-3 で別に確かめる |
| T-2.2-2 | 2.2・6.1・12.1 | 単体 | `particle-field.html`。`still` ありの要素と、なしの対照 | `still` あり: 500ms間隔で `canvas.toDataURL()` を3回取り、その間の `requestAnimationFrame` の登録回数を数える。対照（なし）も同じ | あり: 3回の画像が一致し、粒が現在の図形の形で描かれている（透明でない画素がある）。rAF の登録は500msあたり3回以下（描画ループが休む）。対照: 画像が変わる。`still` を外すと、その時点から再び動く（外した後の画像が変わる）。付け直すと再び止まる | [3.1] 補間の途中の姿で止まらないこと（図形ができた後なら、止まった画像と目標位置の画像が一致する）も、図形の自動切替の周期（`hold`）を短くして確かめる |
| T-2.2-3 | 2.2・6.1・12.1 | 単体 | `dream-city.html`（`cycle="6"`）。`still` ありと対照 | あり: 時間帯ダイヤル（`.ddial`）の `aria-valuenow`、再生ボタン（`.dplay`）の表示、スクロール連動のカメラ（`.dcam` の `transform`）、地上／地下の表示（`.ddepth`）、`.dwarm-in`・`.daurora-in` の `animation-name` を、ページをスクロールしながら読む。対照も同じ | あり: 7秒待っても `aria-valuenow` が自動で変わらない。`.dplay`・`.ddepth` が隠れている。`.dcam` の `transform` が始点（移動0・拡大1）のまま。`.dwarm-in`・`.daurora-in` の `animation` が `none`。時間帯ダイヤルをキー操作（矢印）すると `aria-valuenow` が変わる（手動操作は残る）。対照: `aria-valuenow` が変わる。`still` なしの見え方と動きは今と同じ | [3.2] `cycle="6"` で時間帯の切替を速くする。GOAL の夢の街は変わらないこと |
| T-2.2-4 | 2.2・6.1・14.2 | 複合 | 両幅。HOMEを開く | HOMEの `iframe` の `contentDocument` を調べる | 一時停止のスタイル（`animation-play-state: paused !important`）が足され、`getAnimations()` の `running` が0。アクセスできない場合に限り、`[home-cinema]` の警告だけが出る。`pages/japan-glow.html` 自体のファイルは変わっていない（T-14.2-1 と同じ確認） | [5.3] |
| T-2.2-5 | 2.2 | 複合 | HOMEを開く | 「動きを止める」ボタンへ Tab で到達し、Enter・Space それぞれで押す | キーボードだけで押せ、`aria-pressed` が切り替わる（詳細は T-6.4-2） | [5.4] 5秒を超えて自動で動く表示がHOMEには残らない設計のため、止める操作は演出（カメラ）に効く |

### 要件3: HOME以外の画面は現行方針を保つ

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-3.1-1 | 3.1 | 手動 | 両幅。HOME以外の16画面 | `DESIGN.md` の現行方針（カード・影・装飾を減らした静かなApple風、`.u-display`、例外の明朝見出し）と見比べる | 現行方針のまま | 理由: 「方針どおりか」は見た目の判断で自動化に向かない。自動の下支えは T-14.1-1（CSSの範囲）・T-3.2-1 |
| T-3.2-1 | 3.2 | 複合 | 両幅。HOME以外の16画面（`#profile` `#achievements` `#works` `#mobility` `#aiwork` `#education` `#story` `#turning` `#goal` `#vision` `#roadmap` `#hobby` `#travel` `#castles` `#baseball` `#contact`。画面ごとのハッシュは現行の `index.html` から確定する。`#mobility` は `openWithoutLoad`。1.8） | 各画面を開き、`[data-cine-*]`・`[data-home-motion]`・`video` の数と、HomeCinema のトリガー数を読む | すべて0（スクロール連動の大きな演出も動画の背景もない） | [4.2] 刷新前に通る回帰ガード |
| T-3.2-2 | 3.2・14.1 | 複合 | CONTACT を開く。`sessionStorage.getItem` を、キー `homeMotion:v1` の読み取り回数を数える形に包む | お問い合わせの入力欄に20文字入力する（状態が更新され続ける） | HOMEの判定が繰り返されない（`homeMotion:v1` の読み取りが入力前後で増えない）。他の画面に作用しない | [5.1] 入力のたびに `fx()` が呼ばれても再判定しない |
| T-3.3-1 | 3.3 | 複合 | 演出待ち（1440×900） | HOMEのナビから PROFILE へ移る。移った直後（100ms以内）に `[data-cine-stage]`・`[data-cine-layer]`・HOMEの `main` の有無を読み、`getAnimations()` の `running` で `[data-cine-*]` に属するものを数える | 0（他の画面の表示が始まった時点でHOMEの演出が見えていない） | [6.2] |
| T-3.4-1 | 3.4 | 複合 | 両幅。HOMEと PROFILE を別々に開く | 1440: ヘッダーナビの各項目の矩形、ロゴ、進捗バーを読む。390: モバイルメニューの開閉ボタンの矩形、開いたときの項目の並びと矩形を読む | HOMEと PROFILE で位置・並び・操作（クリックで開閉・遷移）が同じ（矩形は ±1px） | [4.2] 共通部分を変えない |

### 要件4: 検索表示・URLを変えない

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-4.1-1 | 4.1 | 複合 | `index.html` を開く。期待値は刷新前の現行値をテストに固定 | `title`・`meta[name=description]`・`link[rel=canonical]`・OGP（`og:type` `og:site_name` `og:locale` `og:title` `og:description` `og:url` `og:image` `og:image:width` `og:image:height` `og:image:alt`）・Twitterカード（`twitter:*`）の値を読む | 刷新前と完全に一致。canonical は `https://kentaro-sk.github.io/` | [4.2 以降の全タスクで通り続ける回帰ガード] 他仕様で正当に変える場合はこのテストも更新する |
| T-4.1-2 | 4.1 | 複合 | 同上 | `script[type="application/ld+json"]` を読み、JSONとして解析する | `WebSite` と `Person` の2種類があり、各値が刷新前と一致する | 同上 |
| T-4.2-1 | 4.2 | 複合（ファイルのみ） | `images/og-image.jpg` | ファイルを読み、JPEGの先頭からサイズ（SOF）を取る。`og:image` のURLのパスを読む | 幅1200・高さ630。`og:image` が同じURL（`https://kentaro-sk.github.io/images/og-image.jpg`）を指し、ファイルが存在する | ブラウザ不要（CDN 不要） |
| T-4.3-1 | 4.3 | 複合（ファイルのみ） | `sitemap.xml`・`robots.txt` | 内容を読む | `sitemap.xml` の `<loc>` の一覧と `robots.txt` の本文が、刷新前の現行値（テストに固定）と一致 | ブラウザ不要。ファイル全体の差分は T-4.3-2（手動）でも確かめる |
| T-4.3-2 | 4.1・4.2・4.3・4.5 | 複合（ファイルのみ） | `BASE_COMMIT`（1.3・1.9）。CIは `fetch-depth: 0` | (1) `git diff --quiet BASE_COMMIT -- sitemap.xml robots.txt images/og-image.jpg` と、新しいファイルが無いこと。(2) `index.html` の `<head>` を `splitIndexHtml`（1.9）で切り出し、基準と現在の SHA-256 を比べる | どちらも一致（終了コード0・ハッシュ一致）。浅いクローンでローカル実行なら「環境要因で未実行」、CI なら失敗 | [4.2] 回帰ガード（最初から通ることを確かめ、1.9 の方法で1回だけ故意に壊して落ちることを見る）。ブラウザ不要（CDN 不要） |
| T-4.4-1 | 4.4 | 複合 | 画面ごとのハッシュ（現行の `index.html` から確定。例: `#profile` `#story` `#contact` `#goal` `#hobby` `#works`、サブ画面 10 個） | 各ハッシュで `index.html#<hash>` を開き、表示中の `main[data-screen-label]` を読む | 刷新前と同じ画面の `data-screen-label`（対応表はテストに固定）。無効なハッシュは HOME（`spa-navigation` の既存テストと重ならないよう、画面の取り違えだけを見る） | [4.2 以降] 既存の `spa-navigation.test.mjs` は変えない |
| T-4.5-1 | 4.5 | 複合 | `index.html` を開く | `link[rel~="icon"]`・`apple-touch-icon`・`manifest` の `href` を読み、各URLを `fetch` する | URLが刷新前の値と一致し、200で返る | [4.2 以降] 回帰ガード |

### 要件5: お問い合わせを変えない

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-5.1-1 | 5.1 | 複合 | `#contact`。`mocks`: `https://api.web3forms.com/` に `{ success: true }` | 名前・メール・メッセージが空のまま、メールだけ不正な形（`a@b`）、の2通りで送信を押す | 送信されない（`sent` が0）。エラー表示（`err`）が出る | [4.2 以降の回帰ガード] contact-form 仕様のテストが別に作られたら重複を整理する |
| T-5.1-2 | 5.1 | 複合 | 同上。正しい入力 | 送信を押す。成功の偽応答 | `sent` が1件。本文（JSON）に `name`・`email`・`message`・`subject` が入る。成功の表示になり、それより前に「送れた」と出ない | 本番キーを使うが、`mocks` で外へは出ない |
| T-5.1-3 | 5.1 | 複合 | 同上。失敗の偽応答（`status: 500` の JSON、`{ success: false }` の2通り）と、通信エラー（自前ページで `api.web3forms.com` を `abort()`） | 正しい入力で送信を押す | どれも失敗の表示になり、成功の表示は出ない。入力内容が消えない（やり直せる） | |
| T-5.1-4 | 5.1 | 複合 | 同上。成功の偽応答（応答を 500ms 遅らせる） | 送信ボタンを素早く2回押す | `sent` が1件だけ（二重送信の防止） | mocks の応答を遅らせるには、自前ページが必要。難しければ `sent` の件数だけ確かめる |
| T-5.1-5 | 5.1 | 手動 | 本番のメール受信 | CONTACTから実際に送る | 運営者のメールに届く | 理由: 外部サービスへの実送信は行わない（オーナーが行う。タスク9.2） |
| T-5.1-6 | 5.1 | 手動 | CONTACT画面のプライバシー表示 | 見た目を刷新前と見比べる | 同じ表示 | 理由: 文言と見た目の確認（タスク9.2の撮影） |
| T-5.2-1 | 5.2 | 複合 | HOMEを開く（演出待ち後に先頭位置・終章へスクロールの両方） | 終章（`contact`）の「GET IN TOUCH」の矩形と `elementFromPoint` を読み、クリックする | 終章に GET IN TOUCH があり、中心点が自身（被りなし）。クリックでハッシュが `#contact` になり CONTACT 画面が出る | [4.1] |

### 要件6: アクセシビリティと「動きを減らす」設定

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-6.1-1 | 6.1 | 複合 | 両幅。`page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])` のあとHOMEを開く | 12位置で、HOME内の全層の姿勢と `data-home-motion`、HomeCinema のトリガー数、`particle-field`・`dream-city` の `still` を読む | `static`。全層の `transform` が `none` か単位行列（位置・大きさ・回転・奥行きが変わらない）。トリガー0。`still` が付く | [5.1] 保存領域は空のまま。演出が始まらないこと（`home-cinema.js` を読み込まない、または読み込んでも `mount` しない）も確認 |
| T-6.1-2 | 6.1 | 複合 | 同上 | HOME内の `getAnimations()`（`CSSAnimation` と、位置を変える `CSSTransition`）を数える。ホバー・フォーカスの移動も行う | 動くアニメ・位置を変える遷移が0（HOME内のアニメと位置が変わる遷移が止まる） | [4.2] 0〜0.3秒以内の不透明度・色の遷移は許す |
| T-6.1-3 | 6.1 | 複合 | 演出待ち後（1440×900）、`intro` の中ほどにスクロール | `emulateMediaFeatures` を `reduce` に変える（ページ内の変化イベントが届く）。落ち着き＋500ms後に姿勢と本文の位置を読む。続けて `no-preference` に戻し、演出待ち後にトリガー数と姿勢を読む | オンにすると演出が止まり `static`、層の姿勢が恒等、位置・大きさの変化は起きない。オフに戻すと残る理由がなければ演出が再開し、トリガー数が章の数以下 | [7.1] |
| T-6.1-4 | 6.1・7.3 | 複合 | HOME・PROFILE・WORKS を開く（演出なしで可） | HOMEは、見出し「Drive」と本文の最初の `opacity`・`transform`・`filter` を、開いた直後（100ms以内）に読む。PROFILE・WORKS は、開いた直後と1秒後の主要な見出しの `transform`（`translateY`）と `filter`（`blur`）を読む | HOME: 最初から `opacity` 1・`transform` なし・`blur` なし（出現演出を掛けない）。PROFILE・WORKS: 今までどおり出現演出が掛かる（開いた直後は `translateY`・`blur` が掛かり、後に消える。観察できる形は現行の `reveal()` から確定） | [4.5] |
| T-6.2-1 | 6.2 | 複合 | 両幅。(a) 静止（`reduce`）と (b) 演出（演出待ち後、先頭位置に戻して `static` へ移した直後ではなく、先頭位置のまま）の2通り | 見出し・本文・リンク（`href`）・`img`（`src`・`alt`）の抜き出し（T-1.5-3 と同じ取り方）を、両方で行う | (a)・(b) で内容と順番が一致する | [6.2] 場面の切替は静止では行わない |
| T-6.2-2 | 6.2・13.5 | 複合 | 演出待ち後、`intro` の中ほど。「動きを止める」を押す | 押す直前から 600ms間、requestAnimationFrame ごとに、全層の `opacity` と姿勢を記録する | 層の姿勢が変わる瞬間は、その層の `opacity` が 0.01 以下のとき（位置・大きさが見える状態で動かない）。全体の切替が `FADE_LIMIT_MS`（350ms。要件の0.3秒＋ヘッドレスの揺れ50ms。1.3）以内に終わり、最後は `opacity` 1・姿勢が恒等 | [6.4] 6.2 の「0.3秒以内の不透明度の変化だけ」 |
| T-6.2-3 | 6.2 | 単体 | `home-cinema.html`（GSAPあり）。`mount` 済み。層を途中の姿勢にしておく | `unmount(true)` を呼び、2フレームごとに `opacity` を読む。完了後に姿勢を読む | `opacity` が 0へ下がる→姿勢が恒等になる→1へ戻る。合計 `FADE_LIMIT_MS`（350ms。要件の0.3秒＋揺れ50ms。1.3）以内。完了後は `transform`・`will-change` が空。`unmount()`（引数なし）は切替を挟まず即時 | [6.4] CDN 必要 |
| T-6.3-1 | 6.3 | 複合 | 両幅。演出待ち後 | 「動きを止める」を押す。直前と直後の、本文要素の矩形の `top`、`sessionStorage['homeMotion:v1']`、`aria-pressed`、`data-home-motion` を読む | `static`、`aria-pressed="true"`、`userStop` が `true`、層の姿勢が恒等。本文の位置（`getBoundingClientRect().top`）が ±1px 以内で変わらない | [5.4]（保存と属性）、[6.4]（演出中の位置）。演出が無い環境では、押した後の状態だけ確かめる |
| T-6.3-2 | 6.3 | 複合 | 同上。押した後 | (a) HOME→PROFILE→HOME と移る、(b) `page.reload()` する | どちらも `static` のまま、`aria-pressed="true"`、演出が始まらない（同じ訪問＝タブを閉じるまで保つ） | [5.4] |
| T-6.3-3 | 6.3 | 複合 | 押した後 | もう一度押す | `aria-pressed="false"`、`userStop` が `false`。残る理由がなければ演出待ち後に `cinema`、トリガー数が章の数以下 | [7.1] |
| T-6.3-4 | 6.3・13.1 | 複合 | `sessionStorage['homeMotion:v1']` に、(a) `{"userStop":true,"lowFps":false}`、(b) `{"userStop":false,"lowFps":true}`、(c) 壊れた文字列 `'{{'`、(d) 配列 `'[]'`、(e) 型の違う値 `'{"userStop":"yes"}'` をそれぞれ入れ、`page.reload()` | HOMEを開く | (a)(b) `static`。(c)(d)(e) は両方 `false` 扱いで、コンソールエラーなし・例外なし（`pageerror` が0） | [5.1] 境界値・異常系 |
| T-6.4-1 | 6.4 | 複合 | 両幅。HOMEを開く（先頭位置） | 「動きを止める」ボタンの矩形を読む | 画面の内側（矩形の `top` ≥ 0、`bottom` ≤ `innerHeight`、`left`/`right` が幅の内側）。高さ 44px 以上 | [5.4] 最初の画面に入る |
| T-6.4-2 | 6.4・6.6・2.2 | 複合 | HOMEを開く | `page.keyboard.press('Tab')` を繰り返し、ボタンにフォーカスが来るまでの順番を記録する。Enter と Space で押す。`page.accessibility.snapshot` で名前と状態を読む | Tab だけでHOMEの全リンクとボタンへ順に到達し、ボタンにも到達する。Enter・Space で `aria-pressed` が切り替わる。アクセシブルな名前が「動きを止める」、状態が押下（`pressed`） | [5.4] ラベルは固定で状態は `aria-pressed` だけ |
| T-6.4-3 | 6.4 | 複合 | 次の条件ごとにHOMEを開く: (a) 理由なし、(b) `userStop` のみ、(c) `reduce` を模擬、(d) `navigator.connection.saveData = true`、(e) `lowFps: true` を保存 | ボタンの有無と `display` を読む | (a)(b) は表示。(c)(d)(e) は表示されない（止めるものがない・消えない理由がある） | [5.4]（(e)は [7.1]）。(d) は 13.2 と共通の準備 |
| T-6.5-1 | 6.5 | 複合 | 1440×900（390 は T-6.5-1m）。HOMEを開く（静止で可） | 各章の本文中の文字要素について、文字色・下地の色とアルファを読み、下地を白（255,255,255）と黒（0,0,0）の上に合成した2色との比を計算する（テスト側で WCAG の式を実装） | 通常の文字は4.5:1以上、大きい文字（24px以上、または18.66px以上の太字）は3:1以上を、白と黒の両方で満たす | [4.2] 絵の色が最悪（白か黒）でも守れること。実際の絵の上の見え方は T-6.5-2 |
| T-6.5-1m | 6.5 | 複合 | 390×844。HOMEを開く（静止で可） | T-6.5-1 と同じ | 同じ | [4.4] |
| T-6.5-2 | 6.5 | 手動 | 両幅。`npm run visual -- --page HOME --steps 12`（390は `--widths 390 --height 844`） | 12位置の画像で、文字が読めることを目で見る | どの位置でも本文・補助文が読める | 理由: 実際の絵に重なる見え方は計算だけでは確かめきれない（タスク4.2・7.2・9.3） |
| T-6.6-1 | 6.6 | 複合 | HOMEを開く。Tab を繰り返す | フォーカスが当たった各リンク・ボタンの `outline`（幅・スタイル・色）と、その要素が属する章の `data-cine-tone` を読む | 全リンクとボタンにキーボードだけで順に到達できる。リングは幅2px・スタイルあり。クリーム面は Action Blue（#3B82C4）、濃紺面は Gold（DESIGN.md の値）。ほかの色は使わない | [4.2]（リング）、[5.4]（ボタン） |
| T-6.6-2 | 6.6 | 複合 | 両幅。HOMEを開き、`city` の章へスクロール | 時間帯ダイヤル `.ddial` の中心点で `elementFromPoint` を読み、キーボードのフォーカスを当てて矢印キーを押す | 中心点が `.ddial` 自身（本文が重なっていても操作できる）。矢印で `aria-valuenow` が変わる。390では `city` が通常ブロックで操作できる | [6.2 / 7.2] ダイヤルは静止（`still`）でも手動操作を残す |
| T-6.7-1 | 6.7 | 複合 | HOMEを開く。期待する `alt` の一覧は刷新前の現行値（丸写真・挫折のイラスト・活動カード3枚）をテストに固定 | HOME内のすべての `img` の `alt` を読み、飾りの層（グラデーション・`particle-field`・`journey-scene`）の祖先の `aria-hidden` を読む | 内容を持つ画像は刷新前と同じ `alt`（空でない）。飾りの層の親に `aria-hidden="true"`。刷新で足した内容画像には、空でない `alt` がある | [4.1] |
| T-6.8-1 | 6.8 | 手動（CI） | `npm run check:a11y`、CI の pa11y | `index.html` の指摘件数を、タスク1.2の記録（0件）と比べる | 件数が刷新前以下 | 理由: 警告のみのCIチェック（`scripts/check-accessibility.mjs`）で判定する。CI警告は件数を必ず報告（タスク9.4） |

### 要件7: 性能

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-7.1-1 | 7.1 | 手動（CI） | 実装用 Pull Request の最終コミットで CI を3回実行 | 成果物 `lighthouse-reports` から `index.html` の性能・アクセシビリティ・ベストプラクティス・SEO の3回の中央値を読む | 性能の中央値が刷新前の中央値（0.49）以上。アクセシビリティ・ベストプラクティス・SEO の中央値が各0.8以上 | 理由: CIの計測値の中央値で決まり、テストの中では再現できない（タスク10.1）。揺れは刷新前0.37〜0.53 |
| T-7.2-1 | 7.2 | 手動（CI） | 同上 | LCP・TBT・CLS の3回の中央値を読む | LCP 約53.2秒以下、TBT 515ms以下、CLS 0。下回れば、HOMEが原因かを切り分けて報告 | 理由: 同上（タスク10.2） |
| T-7.2-2 | 7.2 | 複合 | 1440×900。`index.html#profile` を開き、`PerformanceObserver({ type: 'layout-shift' })` を仕掛けてから、ナビでHOMEへ移り、演出待ち後に3秒待つ | `hadRecentInput` が false のずれのうち、`sources` の要素がHOMEの `main` 内（`[data-cine-*]`）のものの値の合計を読む | 0（舞台の寸法がCSSで先に決まり、演出の開始でレイアウトが動かない） | [4.2・6.2] CIの CLS の近似（ナビ移動後に限る）。ずれが他の画面由来なら対象外 |
| T-7.3-1 | 7.3 | 複合 | HOMEを開く。(a) GSAP を404で遮断、(b) 通常 | 開いた直後（`load` の前後）に、見出し「Drive」の `opacity`・`animation-name`・矩形と、ヘッダーナビの可視性を読む。通常のときは `home-cinema.js` の `startTime` と `navigation` の `loadEventStart` を比べる | 見出しは `opacity` 1、`animation-name` が `none`（`riseIn` を外している）、画面内に表示。ナビも表示。`home-cinema.js` のリクエストは `load` の後（`startTime` ≥ `loadEventStart`） | [4.1]（見出し・ナビ）、[5.2]（読み込みの時刻） |
| T-7.4-1 | 7.4 | 複合（ファイルのみ） | `js/home-cinema.js` | ファイルサイズ（バイト）と、gzip後のサイズを読む | どちらも `LIMITS.transferBudgetMB`（1.5MB。提案値）以下。目安は20KB未満（design.md。超えたら警告を出す） | [6.1 以降] 新しい画像・データがないことは T-7.4-2 |
| T-7.4-2 | 7.4・7.6 | 手動 | 基準コミットとの差分 | `git diff --stat <基準コミット>` で、追加・変更されたファイルを見る | HOMEの演出用に足したファイルが `js/home-cinema.js` だけ。画像の追加・差し替えなし（あっても1ファイル1MB以下） | 理由: 「刷新で足した」の判定は基準コミットとの差分が要る（タスク9.4）。画像サイズはCIの警告チェックでも見る |
| T-7.5-1 | 7.5 | 手動 | `npm run visual -- --page HOME --fps`（1440×900）、`--widths 390 --height 844 --fps --cpu-throttle 4` | 中央値と下位5%の値を読み、刷新前（2.5 の (a)）と並べる | **合否は付けない（基準が未決）。** オーナーの決定が出たら、決定に従って判定 | 理由: 基準が未決。実機の描画速度は環境依存（タスク9.4） |
| T-7.5-2 | 7.5 | 複合 | 両幅。演出待ち。HOMEの層のインラインの `style` を、スクロール前に取り、12位置で再び取る | 層の `style` に現れるプロパティ名の集合を読む | `transform`・`will-change`・`opacity`（静止への切替時）のみ。`top`・`left`・`width`・`height`・`filter` などを動かさない | [6.3] 動かすのは transform だけ |
| T-7.5-3 | 7.5 | 単体 | `particle-field.html`。変形のない親の中と、`transform: scale(2)` をかけた親の中に1つずつ。同じ寸法 | 2つの `canvas.width`・`canvas.height` と、要素の `offsetWidth`・`offsetHeight` を読む | 変形の有無で `canvas` の画素数が同じ（`offsetWidth × devicePixelRatio（上限1.5）` に等しい）。祖先の変形で大きくならない | [3.1] |
| T-7.5-4 | 7.5 | 複合 | 両幅。HOMEを開く | `particle-field` の `canvas` の実画素数（幅×高さ）と、各舞台で変形する層（depth > 0）の数と面積の合計を読む | `particle-field` が 1440で `LIMITS.particleFieldPx.pc` 以下、390で `.mobile` 以下。1つの舞台で変形する層が3枚以下、面積の合計が舞台の面積の3倍以下 | [6.3] 提案値（design.md の画素の上限） |
| T-7.5-5 | 7.5 | 複合 | 1440×900。演出待ち | 各章が画面に入っている位置・入っていない位置で、層の `will-change` を読む | 画面に入っている章の層にだけ `transform`、外れた章の層は空 | [6.3] |
| T-7.6-1 | 7.6 | 手動（CI） | CI の画像サイズ警告（`scripts/check-image-sizes.mjs`） | 警告の一覧を読む | 刷新で追加・差し替えた画像が1MBを超えていない（新しい画像は足さない方針） | 理由: 「追加・差し替え」の判別は差分が要る。既存画像の警告は刷新前から出ているため、報告の対象（タスク9.4） |
| T-7.7-1 | 7.7 | 複合 | `index.html` を開く。期待値は刷新前の現行値 | `link[href*="fonts.googleapis.com"]` の `family=` の一覧と、`@font-face` の `font-family` の一覧を読む | Google Fonts の5書体と自己ホストの Parisienne の6書体で、刷新前と同じ（増えていない） | [4.2 以降] 回帰ガード |
| T-7.8-1 | 7.8 | 複合（ファイルのみ） | プロジェクト直下 | `vite.config.*`・`webpack.config.*`・`rollup.config.*`・`package.json` の `scripts.build`・`dependencies` の有無、`index.html` の `<script>` の種類を読む | ビルド設定・フレームワークがない。`index.html` に新しい `<script src>` がなく、`js/home-cinema.js` は動的に読み込むだけ（HTMLに固定の `<script src>` を書かない） | [6.2 以降] 演出ファイルの読み込みは動的 |
| T-7.9-1 | 7.9 | 複合（ファイルのみ） | `index.html` | `<script src="https://…">` をすべて読む | すべて `integrity` と `crossorigin` つきで、版が固定（`@x.y.z`）。刷新前から新しい外部スクリプトが増えていない（集合が刷新前と一致） | [6.2 以降] 回帰ガード。動的に足す `home-cinema.js` は同一オリジンの相対パス |

### 要件8: PCとスマホでの表示

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-8.1-1 | 8.1 | 複合 | 1440×900（390 は T-8.1-1m）。全17画面（HOME＋HOME以外16画面）を `index.html#<hash>` で開く（`#mobility` は `openWithoutLoad`。1.8） | 各画面で `document.documentElement.scrollWidth` と `clientWidth` を比べる。HOMEは12位置でも読む | すべて `scrollWidth ≤ clientWidth`（横にはみ出さない）。刷新前からの例外は除外リストに理由つき | [4.2・7.2] 回帰ガード（最初から通ることを確かめる）。除外は 1.10 |
| T-8.1-1m | 8.1 | 複合 | 390×844。T-8.1-1 と同じ全17画面 | T-8.1-1 と同じ | 同じ。HOMEは12位置でも | [4.4・7.2]（`#mobility` は `openWithoutLoad`） |
| T-8.2-1 | 8.2 | 複合 | 両幅。全17画面を開く（`#mobility` は `openWithoutLoad`。1.8） | 各画面で `errors`（コンソールエラー・ページエラー）を読む | 0件（遮断した資源由来を除く。既知の除外は 1.10 の `KNOWN_ISSUES`（`flagcdn.com` 由来など）だけ。`mobility` は基準の `knownErrors` に含まれるものだけ許す） | [4.2 以降] |
| T-8.2-2 | 8.2 | 複合 | 両幅。演出待ち | HOMEを12位置まで順にスクロールし、`page.on('console')` で集めた `warning`（`[home-cinema]` で始まるもの）と `errors` を読む | `errors` が0。`[home-cinema]` の警告が0（短い章・上限超えの警告が出ない） | [6.2・7.2] |
| T-8.3-1 | 8.3 | 複合 | 1440×900 と 390×844 でHOMEを開く（静止で可） | 見出し・本文・リンク（行き先）・画像（`src`・`alt`）を文書の順に抜き出し、空白を正規化して比べる | 両幅で同じ内容・同じ順番。各画面への入口（活動カード・GET IN TOUCH）が両幅にある | [4.4]（390 が要るため） |
| T-8.4-1 | 8.4 | 手動 | `scripts/visual-check.mjs` の既定の幅 | ファイルを読み、既定の幅が `1440` と `390` の2つであることを見る | 2つのまま変わっていない | 理由: 確認作業の取り決めで、振る舞いのテストにならない（タスク2.x の確認の撮影で足りる） |

### 要件9: 外部素材とライセンス

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-9.1-1 | 9.1 | 手動 | 刷新で見た目に使った素材の一覧（Pull Request の差分） | 差分の画像・書体・コードの出所を見る | 自作か、台帳に確認済みで載る外部素材だけ | 理由: 規約・ライセンスの判断は人（メインが一次情報で確かめる）（タスク9.5） |
| T-9.2-1 | 9.2 | 複合（ファイルのみ） | `docs/asset-licenses.md` | 表の列見出しと行を読む | 列が「素材・用途・入手元・ライセンス名・無料であること・Web公開での利用可否・確認日・確認者・状態」。GSAP 3.12.5 の行がある | **後追いのテスト**（8.2 が完了するまで RED。tasks.md の 8.x は「対象外」のため、9.5 までにテスト担当が追加する。メインが判断） |
| T-9.3-1 | 9.3・10.5 | 複合（ファイルのみ） | 同上 | 「状態」が「採用」の行と「未確認で不採用」「有料のため不使用」の行を読む | 「採用」の行は、ライセンス名・無料であること・確認日の欄が空でない（「要確認」は空でない扱いで通し、テストの出力で報告する）。Fontshare・CTA Gallery・Footer Design・60fps・AIデザインスキル・MotionSites の行が「不採用」か「不使用」で並ぶ | 後追い（T-9.2-1 と同じ）。「要確認」が残れば、オーナーへの報告事項 |
| T-9.4-1 | 9.4 | 手動 | 刷新の差分と参考サイトの内容 | 差分のデザイン・画像・コードが参考サイト（CTA Gallery 等）の掲載物でないことを見る | 考え方だけを参考にし、転用がない | 理由: 転用かどうかは人の判断（タスク9.5） |
| T-9.5-1 | 9.5 | 手動 | 作業の手順 | AI Website Cloner などの再現ツールを使っていないことを確かめる | 使っていない | 理由: 作業手順の確認でファイルに残らない（タスク9.5の報告） |

### 要件10: 課金が必要なものを使わない

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-10.1-1 | 10.1・7.9 | 複合 | HOMEを開く（演出待ち）。許可する外部ホストは刷新前の現行（`cdn.jsdelivr.net`・`unpkg.com`・`fonts.googleapis.com`・`fonts.gstatic.com`・`cdnjs.cloudflare.com`・`api.web3forms.com`）をテストに固定 | `performance.getEntriesByType('resource')` の `name` から外部ホストの集合を作る | 許可リストの内側だけ。新しい外部サービスがない | [6.2 以降] 回帰ガード。課金の有無そのものは T-10.1-2 |
| T-10.1-2 | 10.1・10.2・10.5 | 手動 | 刷新の差分・台帳 | 課金が必要なサービス・素材・プロンプト・フォントがないことを見る | ない。未確認のものは使っていない | 理由: 「課金が必要か」の判断は人（タスク9.5） |
| T-10.2-1 | 10.2・10.3 | 複合（ファイルのみ） | `index.html`・`css/`・`js/`・`DESIGN.md`・`docs/specs/design-refresh/` | 大文字小文字を区別せず `motionsites` を検索する | `index.html`・`css/`・`js/` に0件。`docs/` は台帳（`asset-licenses.md`）の「有料のため不使用」の行と、この仕様の文書の「使わない」という記述のみ | プロンプトの本文は検索では見つけられないため、T-10.3-1 を併せて行う |
| T-10.3-1 | 10.3 | 手動 | コミットメッセージ・Pull Request の本文・コメント | 有料プロンプトの本文がないことを見る | ない | 理由: コミット・PR は git/GitHub の側にあり、テストの対象外（gitleaks は鍵だけを見る）（タスク9.5） |
| T-10.4-1 | 10.4 | 複合 | HOMEを開く | HOMEの `main` 内の `input[type=password]`・`form` と、本文のテキストを読む | パスワード欄・フォームがない。本文に `購入`・`決済`・`会員登録`・`ログイン`・`sign up`・`log in`・`subscribe`・`有料` を含まない（大文字小文字を区別しない） | [4.1] 現行文言との重なりがあれば、除外を理由つきで書く |

### 要件11: デザインの正本を同時に更新する

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-11.1-1 | 11.1 | 複合（ファイルのみ） | `DESIGN.md` | 本文を読む | 新しい節の見出し「HOMEの映画的な見せ方」、方向性C、「動画」を使わずスクロール連動のみ、動きの上限（2倍・45度・傾きなし・0.5秒）、静止へ切り替える条件（動きを減らす・データ節約・止める操作・描画が遅い）、`motion-toggle`・`cine-chapter` の語がある | 後追いのテスト（T-9.2-1 と同じ扱い） |
| T-11.2-1 | 11.2 | 複合（ファイルのみ） | `DESIGN.md` | 本文を読む | 「HOME以外」の画面が2026-09-19の現行方針を保つ旨の記述がある。「3Dチルト・強いパララックス」の禁止が「HOME以外」に限ると読める | 後追い |
| T-11.3-1 | 11.3 | 手動 | `DESIGN.md` と実装 | 章ごとに記述と実装の食い違いを点検する | 食い違いなし（あれば直した箇所を報告） | 理由: 文書と実装の意味の突き合わせは人の判断（タスク9.5） |

### 要件12: 動きの強さの上限と酔いへの配慮

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-12.1-1 | 12.1 | 複合 | 1440×900。演出待ち | 速くスクロール（1秒で3画面分）しながら、requestAnimationFrame ごとに2秒間、全層の `opacity` を記録し、増減の向きが入れ替わる回数を数える | 1秒あたり3回以下（点滅しない） | [6.2] |
| T-12.1-2 | 12.1 | 複合 | HOMEを開く（静止で可） | HOMEの `getAnimations()` のうち、`opacity`・`background`・`filter` を変え、1周期が333ms未満で繰り返すものを数える | 0件（1秒に3回を超えて点滅する表示がない） | [4.1] |
| T-12.2-1 | 12.2 | 複合 | 1440×900。演出待ち | 各舞台あり章で、舞台の `backgroundColor` を章の行程の始・中・終で読む | 章の中で変わらない（クリームの章は常にクリーム、濃紺の章は常に濃紺）。`data-cine-tone` と一致 | [6.2] 解釈（オーナー確認事項7）: 章の境目が普通にスクロールで入れ替わることは対象外 |
| T-12.2-2 | 12.2 | 複合 | 両幅。HOMEを開く | 面積が舞台の25%以上の層・要素に、`opacity`・`background` の `animation`・`transition` が付いていないかを読む | 付いていない（画面の大部分が0.5秒以内に白↔黒へ切り替わる表示がない） | [4.1] |
| T-12.3-1 | 12.3・12.5 | 単体 | `home-cinema.html`。`validatePath` に、(a) `chapters` の全章（1440と390の章の行程の見積もり値を `viewportsPerChapter` として）、(b) 悪い道筋5種類（行程0.8画面未満、画面1つ分でズーム比2超、向きの変化45度超、不連続、先頭が恒等でない）を渡す | 呼ぶ | (a) すべて `ok: true`（`city` の390だけは行程0で `too-short` として除かれる）。(b) 5種類がそれぞれ `ok: false` で、`reason` が `too-short`・`zoom`・`yaw`・`discontinuous`・`not-identity-start` と対応する | [6.1] 上限は `LIMITS` を参照 |
| T-12.3-2 | 12.3 | 単体 | `home-cinema.html`。`chapters` の全章 | `poseAt` を200点で標本化し、画面1つ分の進み具合（`1 / viewportsPerChapter`）あたりのズーム比（大きい方÷小さい方）の最大と向きの変化の最大を、テスト側で再計算する | ズーム比が `LIMITS.maxZoomRatioPerViewport`（2）以下、向きの変化が `maxYawDegPerViewport`（45）以下 | [6.1] `validatePath` の実装に頼らず独立に確かめる |
| T-12.3-3 | 12.3 | 複合 | 両幅。演出待ち | 各章で、画面1つ分（`innerHeight` px）スクロールする前後の depth 1 の層の姿勢を読み、拡大率の比とY軸回転の差を計算する | 拡大率の比が2以下、Y軸回転の差が45度以下 | [6.2]。depth が1未満の層はこれより小さい |
| T-12.3-4 | 12.3・12.5 | 複合 | 両幅。演出待ち。`page.on('console')` で警告を集める | HomeCinema のトリガーに対応する章のIDを読む。12位置まで通してスクロールする | 1440: `prologue`・`intro`・`setback`・`vision`・`city` の全章にトリガーがある。390: `city` を除く4章。`[home-cinema]` の警告（短い章・上限超え）が0。**章の長さと道筋は両方の幅で検査を通る** | [7.2] |
| T-12.4-1 | 12.4 | 単体 | `home-cinema.html` | `poseAt` の戻り値のキーを読む | `x`・`y`・`zoom`・`yaw` の4つだけ（ロールと上下の回転を持たない） | [6.1] |
| T-12.4-2 | 12.4 | 複合 | 両幅。演出待ち | 12位置で全層の `transform` の行列から Z軸回転と X軸回転を求める | どちらも 0（0.001度以内）。画面が傾かない | [6.2] |
| T-12.5-1 | 12.5 | 単体 | `home-cinema.html` | `poseAt` を、キーの境目の前後 0.001 の差で呼ぶ（全キー） | 境目の前後で姿勢の各成分の差が、章の最大変化量の2%以下（場面が飛ばない） | [6.1] |
| T-12.5-2 | 12.5 | 複合 | 1440×900。演出待ち | 各章の中で、1pxずつ20ステップスクロールし、そのつど落ち着き後に depth 1 の層の拡大率を読む | 隣り合うステップの拡大率の差が、その章の拡大率の最大値と最小値の差の5%以下 | [6.2] |
| T-12.6-1 | 12.6 | 複合 | 1440×900。演出待ち | `intro` の中ほどへ `scrollTo` し、停止後 1.2秒間、50msおきに拡大率を読む | 目標の姿勢へ向かって動き、行き過ぎて戻らない（動きが単調。目標を超えない）。動きは `scrub` の追従だけ | [6.2] back・elastic のイージングを使わない |
| T-12.6-2 | 12.6 | 複合 | 1440×900。演出待ち | 位置Bへ、(a) 1回の `scrollTo`、(b) 20回に分けた小刻みなスクロール、の2通りで移り、落ち着き後の姿勢を読む | (a)(b) の姿勢が一致する（動きの量は、スクロールの量だけで決まる） | [6.2] |

### 要件13: 低スペック端末での静止表示への切替

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-13.1-1 | 13.1 | 単体 | `home-cinema.html`（GSAPあり）。`requestAnimationFrame` を `LOW_FPS_THRESHOLD` の半分のコマ数に差し替える。`mount` の `onFallback` を記録 | `mount` 後、`LOW_FPS_WARMUP_MS + LOW_FPS_DURATION_MS + 1000ms` 待つ | `onFallback('low-fps')` が1回だけ呼ばれる | [6.4] 定数は `home-cinema.js` の先頭から読む。値は決め打ちしない |
| T-13.1-2 | 13.1 | 単体 | 同上。コマ数を `LOW_FPS_THRESHOLD` の2倍に差し替える | `LOW_FPS_WARMUP_MS + LOW_FPS_DURATION_MS × 1.5` 待つ | `onFallback` が呼ばれない | [6.4] |
| T-13.1-3 | 13.1 | 単体 | 同上。低いコマ数 | `LOW_FPS_WARMUP_MS` より短い間（−200ms）だけ低いコマ数にし、その後は通常のコマ数に戻して `LOW_FPS_DURATION_MS × 1.5` 待つ | `onFallback` が呼ばれない（開始直後の揺れは数えない） | [6.4] |
| T-13.1-4 | 13.1 | 単体 | 同上。`document.hidden` を true に上書きし `visibilitychange` を送る。低いコマ数のまま `LOW_FPS_WARMUP_MS + LOW_FPS_DURATION_MS × 2` 待つ。その後 `hidden` を false に戻す | 待つ間と、戻した直後の `onFallback` を読む | 裏にいる間は呼ばれない。戻した直後にも、継続時間が満たされるまでは呼ばれない | [6.4] タブが裏の間は測らない |
| T-13.1-5 | 13.1 | 単体 | 同上 | 低いコマ数を `LOW_FPS_DURATION_MS` より短い間だけ続け、通常に戻して待つ | `onFallback` が呼ばれない（一瞬の低下は数えない）。続けて、継続時間を満たす低いコマ数にすると呼ばれる | [6.4] 境界値（継続時間の前後） |
| T-13.1-6 | 13.1・6.3 | 複合 | `sessionStorage['homeMotion:v1']` に `{"userStop":false,"lowFps":true}` を入れて開く。ボタンは非表示 | HOMEを開き、演出待ちを試し、「動きを止める」を探す | `static`、ボタンなし、演出が始まらない（消えない理由が残る）。同じタブで HOME→PROFILE→HOME と移っても `static` のまま | [7.1] 描画の遅さの検出そのものは T-13.1-1〜5 と T-13.1-7 |
| T-13.1-7 | 13.1 | 手動 | `npm run visual -- --page HOME --fps --cpu-throttle 20`（またはメインが CDP で `Emulation.setCPUThrottlingRate`） | HOMEをスクロールし続ける | `LOW_FPS_WARMUP_MS + LOW_FPS_DURATION_MS`（定数。1.3）の前後で静止表示に変わり、切替の前後で本文の位置が変わらない | 理由: 実描画の速さは環境で変わる。基準値が未決のため、決定値が出てからの確認（タスク6.4・7.1・9.4） |
| T-13.2-1 | 13.2 | 複合 | `index.html#profile` を開き、`Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true })` をしてからナビでHOMEへ移る | 3秒待ち、`performance.getEntriesByType('resource')` の `home-cinema.js` の有無と `data-home-motion`、`still` を読む | `static`。`home-cinema.js` が読み込まれていない。`still` が付く | [5.1・5.2] |
| T-13.2-2 | 13.2 | 複合 | 同上。`saveData: false`（対照） | 演出待ち | `cinema` になり、`home-cinema.js` が読み込まれている | [6.2] |
| T-13.3-1 | 13.3 | 複合（ファイルのみ） | `index.html`・`js/home-cinema.js` | ファイルの本文に `getBattery`・`BatteryManager`・`power-saving` があるかを探す | 0件（電池や省電力の状態を条件に使わない。要件13.3の改訂） | [5.1] ブラウザ不要（CDN 不要）。演出が始まる前から確かめられる |
| T-13.3-2 | 13.3 | 複合 | `navigator.getBattery` を、呼び出し回数を数える関数（低電池を返す）で上書きし、`index.html#profile` からナビでHOMEへ移る。演出待ち | 呼び出し回数と `data-home-motion` を読む | 呼び出し0回。低電池でも他の理由がなければ `cinema` になる | [6.2] 演出が始まる 6.2 以降のタスクで書く（GSAP が届く環境が要る） |
| T-13.4-1 | 13.4 | 複合 | `index.html#profile` を開き、`CSS.supports` を `position: sticky`・`translate3d` で false を返すように上書き（別の通常として `ResizeObserver` を `undefined` にする2通り）してからナビでHOMEへ移る | 3秒待ち、`errors` と `data-home-motion` を読む | `static`（`unsupported`）。コンソールエラー・ページエラーが0。見出し・本文・リンクが表示される | [5.1] 上書きでほかの画面が壊れないか注意（HOMEへ移る直前に行う） |
| T-13.4-2 | 13.4 | 単体 | `home-cinema.html`。`ResizeObserver`（または `IntersectionObserver`）を `delete` した状態 | `mount` を呼ぶ | 例外なしで `false` を返し、何も作らない（トリガー0） | [6.2] |
| T-13.5-1 | 13.5 | 複合 | 両幅。演出待ち後、`intro`・`setback` の中ほど（スクロール位置はそのまま） | 「動きを止める」を押す前と、切替の完了後（500ms後）に、本文の各要素（`h1` `h2` `p` `a` `button`）の矩形の `top` と、`document.documentElement.scrollHeight` を読む | 位置の差が ±1px 以内、文書の高さが同じ（読んでいる場所が飛ばない） | [6.4・7.1] |
| T-13.5-2 | 13.5 | 複合 | 同上 | `emulateMediaFeatures` を `reduce` に変える。T-13.5-1 と同じ測定をする | 同じ（位置の差が ±1px 以内、文書の高さが同じ） | [7.1] 自動の切替（low-fps）と同じ経路 `unmount(true)` |
| T-13.5-3 | 13.5 | 複合 | 両幅。(a) 静止（`reduce`）と (b) 演出あり（演出待ち、先頭位置）の2通り | 本文の各要素の矩形（スクロール位置0）と文書の高さを読む | (a)(b) で一致する（演出の有無で配置が同じ） | [4.1・6.2] |

### 要件14: 範囲は今回HOMEのみ

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-14.1-1 | 14.1・14.4 | 複合 | `css/site.css` | 本文から「HOME刷新」を含むコメント以降を切り出し、`<style>` として空のページに入れる。`@media` の中も含め、すべての規則のセレクタを読む | すべてのセレクタが `[data-screen-label="HOME"]` を含む（その内側にだけ効く）。「HOME刷新」ブロックより前（既存のルール）は、HOME専用パッチの削除を除き、変わっていない（T-14.1-2 で確認） | [4.2] CSSの範囲を機械的に確かめる。ブロックの先頭のコメントに「HOME刷新」と書くことが前提 |
| T-14.1-2 | 14.1 | 複合 | `index.html`・`pages/*.html`・`css/site.css` | 削除したパッチ名（`home-hero-pad`・`particle-field-box`・`home-intro-row` のうち使われなくなったもの）を検索する。`dream-city-wrap` の使用箇所を読む | 削除したパッチ名が `index.html` と `pages/` のどこにも現れず、`css/site.css` にも規則が残っていない。`dream-city-wrap` は GOAL・VISION に残り、規則も残っている | [4.3] 刷新前から削除対象を取る（タスク4.3の報告と照合） |
| T-14.1-3 | 14.1・14.3 | 複合（ファイルのみ） | `BASE_COMMIT`。`index.html` の基準と現在 | `splitIndexHtml`（1.9）で、HOME の `<main>`、HOME以外の各 `<main data-screen-label>`、ヘッダー・フッター・残りに分け、HOME の `<main>` 以外のブロックの SHA-256 を比べる。`ALLOWED_INDEX_EDITS`（`Component` の判定呼び出しの最小の追加行）は比較の前に両側から取り除く | HOME の `<main>` 以外はすべて一致。差分があれば、どのブロックか（画面ラベル・ヘッダー・フッター・残り）を出す。許可リストの項目はすべて `reason` つき | [4.2] 回帰ガード（最初から通る）。ブラウザ不要（CDN 不要） |
| T-14.2-1 | 14.2 | 複合 | 両幅。`pages/hobby-castles.html`・`pages/hobby-travel.html`・`pages/mobility-3d.html`・`pages/japan-glow.html` を直接開く（`mobility-3d.html` は `openWithoutLoad`。1.8。ほかの3ページは `open`） | 各ページの `errors`、横のはみ出し、`document.title` を読む | エラー0、はみ出しなし。既知の除外は 1.10 のとおり（`hobby-travel` の `flagcdn.com` 由来のエラーだけを理由つきで除く。`mobility-3d` は基準の `knownErrors` に含まれるものだけ許す） | [4.2 以降] 回帰ガード（最初から通る）。ファイルの差分は T-14.2-2 |
| T-14.2-2 | 14.2 | 複合（ファイルのみ） | `BASE_COMMIT`（1.9） | `git diff --quiet BASE_COMMIT -- pages/` と、`git ls-files --others --exclude-standard -- pages/` を実行する | 終了コード0（差分なし）、新しいファイルなし | [4.2] 回帰ガード（最初から通る。1.9 の方法で1回だけ故意に壊して落ちることを見る）。ブラウザ不要（CDN 不要） |
| T-14.3-1 | 14.3 | 複合 | 両幅（1440×900・390×844）。HOME以外の16画面（`mobility` は `openWithoutLoad`。1.8）。基準は `tests/fixtures/non-home-fingerprint.json`（基準コミットの木から作ったもの） | `collectFingerprint`（1.9）で現在の指紋を集め、`compareFingerprint` で基準と比べる | 16画面×2幅のすべてで、主要要素の数・位置（±1px）・計算後スタイルが基準と一致（HOME以外の見た目が刷新前と同じ）。差分は「画面・幅・要素・項目・基準値・現在値」で先頭10件を出す。書体の環境差があるときはスタイルと件数だけを比べ、一部未実行と出す | [4.2] 回帰ガード（最初から通る。1.9 の方法で故意に壊して落ちることを1回見る）。画面ごとのハッシュは T-4.4-1 と同じ対応表。一覧は1つの `describe` を幅ごとに分け、1ファイルが数十秒に収まるようにする |
| T-14.3-2 | 14.3 | 手動 | T-14.3-1 が見ない部分: `canvas`・3D（`mobility-3d`）・画像の絵柄・動き。前用フォルダの画像（タスク1.4・2.4）と刷新後の撮影（同じ条件） | HOME以外の16画面と `pages/` の4ページを、両幅で見比べる | 刷新前と同じ見た目 | 理由: 比較元の画像はリポジトリの外に置く（コミットしない）ため、テストの中で比べられない。位置・スタイルは T-14.3-1 が自動で確かめるので、目視は絵柄と動きだけ（タスク9.1） |
| T-14.4-1 | 14.4 | 複合 | 両幅。PROFILE・STORY・CONTACT を開く。期待値は刷新前の現行値（ヘッダー・フッター・モバイルメニューの `position`・`height`・`background-color`・`box-shadow`・`z-index`）をテストに固定 | 各画面でヘッダー・フッターの `getComputedStyle` を読む | 刷新前と一致（HOMEでの見え方の変更が、他の画面に漏れていない） | [4.2 以降] 回帰ガード |
| T-14.5-1 | 14.5 | 手動 | Pull Request の差分 | HOME以外への展開（別画面の見た目・演出の追加）がないことを見る | ない | 理由: 範囲の判断は人（タスク9.1・9.5） |

### 要件15: 色と書体は現行のまま

| ID | 要件 | レベル | 前提・入力 | 操作 | 期待結果 | 備考 |
|---|---|---|---|---|---|---|
| T-15.1-1 | 15.1 | 複合 | HOMEを開く。期待値は刷新前の現行値をテストに固定 | HOMEの見出し「Drive」・`h2`（明朝）・本文・ラベル・署名の `font-family` を読む | 見出し（HOMEの明朝）、本文（Zen Kaku Gothic New）、ラベル（等幅）、署名（Parisienne）が刷新前と同じ | [4.1] |
| T-15.1-2 | 15.1 | 複合 | HOMEを開く。許可する色の集合は、刷新前の現行のHOMEで使われている `color`・`background-color`・`border-color` のRGB（アルファを除く）と DESIGN.md の Colors のトークン | HOME内の全要素の `color`・`background-color`・`border-color` をRGBで集める | すべて許可の集合の内側（アルファだけ違う色は同じ色として扱う） | [4.1] |
| T-15.2-1 | 15.2 | 複合 | `css/site.css` の「HOME刷新」ブロック（T-14.1-1 と同じ切り出し）と `DESIGN.md` | ブロック内の色のリテラル（`#hex`・`rgb()`・`rgba()`・`hsl()`）と `font-family` を読む | 色はすべて許可の集合（T-15.1-2）の内側。`font-family` は既存の6書体だけ | [4.2] 新しい色・書体を加えていない |

---

## 3. タスクとテストIDの対応（tasks.md の「テスト先行」の欄との突き合わせ）

「テスト先行」の欄があるタスクは、次の表のテストIDを、担当が先に書いて失敗（RED）を確かめる。「再実行」は、そのタスクの時点で前のタスクのテストが通り続けること。

| タスク | テスト先行（tasks.md） | 担当 | テストID（新しく書く） | 再実行（既存のテスト） |
|---|---|---|---|---|
| 0.1 | 対象外（この文書） | — | — | — |
| 1.1〜1.5 | 対象外（計測と文書） | — | — | — |
| 2.1 | unit（確認用スクリプト） | **対象外とする** | なし。理由: `scripts/visual-check.mjs` は関数を公開せず、実行にブラウザと画面撮影が要る開発用のコマンドで、本番に出ない。tasks.md の取り決めどおり、タスクの「確認」の撮影（`--hash contact` など）で確かめる。既定の幅は T-8.4-1（手動） | — |
| 2.2 | unit（同上） | 対象外とする | なし（同上）。`[home-cinema]` の警告が出ないことは T-8.2-2 が確かめる | — |
| 2.3 | unit（同上） | 対象外とする | なし（同上）。`--reduced-motion` の効き方は T-6.1-1 が、フレームレートの値は T-7.5-1（手動）が確かめる | — |
| 2.4・2.5 | 対象外 | — | — | — |
| 3.1 | unit | sdd-unit-tester | T-2.2-2、T-7.5-3 | — |
| 3.2 | unit | sdd-unit-tester | T-2.2-3 | — |
| 3.3 | 対象外 | — | — | — |
| 4.1 | integration | sdd-integration-tester | T-1.4-4、T-1.5-3、T-2.1-1、T-5.2-1、T-6.7-1、T-7.3-1、T-10.4-1、T-12.1-2、T-12.2-2、T-13.5-3、T-15.1-1、T-15.1-2 | — |
| 4.2 | integration | sdd-integration-tester | **新しく RED を確かめるもの（1440 だけ）**: T-1.4-1、T-1.4-2、T-1.4-3、T-1.4-5、T-3.4-1、T-6.1-2、T-6.5-1、T-6.6-1（リング）、T-7.2-2、T-14.1-1、T-15.2-1。**回帰ガード（RED にならない。刷新前の状態で最初から通ることを確かめる。通らなければテストの誤りか刷新前からの既知問題。1.9 の方法で1回だけ故意に壊して落ちることも見る）**: T-3.2-1、T-4.1-1、T-4.1-2、T-4.2-1、T-4.3-1、T-4.3-2、T-4.4-1、T-4.5-1、T-5.1-1〜T-5.1-4、T-7.7-1、T-8.1-1（1440）、T-8.2-1、T-14.1-3、T-14.2-1、T-14.2-2、T-14.3-1、T-14.4-1 | T-1.4-4 ほか 4.1 のテスト |
| 4.3 | integration | sdd-integration-tester | T-14.1-2 | 4.1・4.2 のテスト、T-3.2-1、T-8.1-1 |
| 4.4 | integration | sdd-integration-tester | **390 のテスト（`m` つき）と 390 のレイアウト**: T-1.4-1m、T-1.4-2m、T-1.4-3m、T-1.4-5m、T-1.4-6、T-6.5-1m、T-8.1-1m、T-8.3-1。1440 と 390 でテストを分けたので、4.2 と同じIDを二重に割り当てない | 4.1・4.2 のテスト、GOAL の表示（T-8.1-1・T-8.2-1）、T-14.3-1 |
| 4.5 | integration | sdd-integration-tester | T-6.1-4 | 4.1〜4.4 のテスト |
| 5.1 | integration | sdd-integration-tester | T-3.2-2、T-6.1-1、T-6.3-4、T-13.2-1、T-13.4-1、T-13.3-1（ファイルの確認だけ。実行する T-13.3-2 は 6.2） | 4.x のテスト |
| 5.2 | integration | sdd-integration-tester | T-1.6-1、T-1.6-2、T-1.7-3、T-7.3-1（読み込みの時刻）、T-13.2-1（読み込まない） | 5.1 のテスト |
| 5.3 | integration | sdd-integration-tester | T-2.2-1、T-2.2-4 | 5.1・5.2 のテスト |
| 5.4 | integration | sdd-integration-tester | T-2.2-5、T-6.3-1（保存と属性）、T-6.3-2、T-6.4-1、T-6.4-2、T-6.4-3、T-6.6-1（ボタン） | 5.1〜5.3 のテスト |
| 6.1 | unit | sdd-unit-tester | T-1.1-4、T-1.2-2、T-12.3-1、T-12.3-2、T-12.4-1、T-12.5-1 | — |
| 6.2 | integration（＋単体の片付け） | sdd-integration-tester（T-1.7-2・T-1.8-3・T-13.4-2 は sdd-unit-tester） | T-1.1-1、T-1.1-2、T-1.1-3、T-1.2-1、T-1.3-1、T-1.3-2、T-1.7-1、T-1.7-2、T-1.8-1、T-1.8-2、T-1.8-3、T-1.6-4、T-3.3-1、T-6.2-1、T-8.2-2、T-12.1-1、T-12.2-1、T-12.3-3、T-12.4-2、T-12.5-2、T-12.6-1、T-12.6-2、T-13.2-2、T-13.3-2、T-13.4-2、T-13.5-3（演出あり） | T-1.4-1・T-1.4-1m（演出あり）、T-7.4-1、T-7.8-1、T-7.9-1、T-10.1-1 |
| 6.3 | integration | sdd-integration-tester | T-1.1-5、T-1.4-7、T-1.6-3、T-7.5-2、T-7.5-4、T-7.5-5 | 6.2 のテスト |
| 6.4 | unit ＋ integration | sdd-unit-tester（T-13.1-1〜5、T-6.2-3）／ sdd-integration-tester（T-6.2-2、T-13.5-1） | T-13.1-1、T-13.1-2、T-13.1-3、T-13.1-4、T-13.1-5、T-6.2-3、T-6.2-2、T-13.5-1 | 6.2・6.3 のテスト |
| 7.1 | integration | sdd-integration-tester | T-1.8-4、T-6.1-3、T-6.3-3、T-6.4-3（(e)）、T-13.1-6、T-13.5-2 | 5.x・6.x のテスト |
| 7.2 | integration | sdd-integration-tester | T-12.3-4 | T-1.4-1・T-1.4-1m（演出あり）、T-8.1-1・T-8.1-1m、T-8.2-2 |
| 8.1 | 対象外（文書） | — | 後追い（書く方針）: T-11.1-1、T-11.2-1。8.1 が終わるまで RED のため、タスクの順は 8.1 の後ろ（9.5 の前）に置く | — |
| 8.2 | 対象外（文書） | — | 後追い（書く方針）: T-9.2-1、T-9.3-1。8.2 が終わるまで RED のため、タスクの順は 8.2 の後ろ（9.5 の前）に置く | — |
| 8.3 | 対象外（文書） | — | — | — |
| 9.1 | 対象外（確認。`npm test` の全件を流す） | — | 手動: T-3.1-1、T-14.3-2、T-14.5-1。自動（`npm test` に含まれる）: T-14.1-3、T-14.2-2、T-14.3-1 | `npm test` 全件 |
| 9.2 | 対象外（確認） | — | 手動: T-5.1-5、T-5.1-6。自動（`npm test` に含まれる）: T-4.3-2 | T-4.x、T-5.x |
| 9.3 | 対象外（確認） | — | 手動: T-6.5-2、T-13.1-7（基準値が決まってから） | T-6.x、T-12.x、T-13.x |
| 9.4 | 対象外（確認） | — | 手動: T-7.4-2、T-7.5-1、T-6.8-1、T-7.6-1 | T-7.4-1、T-7.8-1 |
| 9.5 | 対象外（確認） | — | 手動: T-9.1-1、T-9.4-1、T-9.5-1、T-10.1-2、T-10.3-1、T-11.3-1 | T-10.2-1 |
| 10.1・10.2 | 対象外（CI 計測） | — | 手動（CI）: T-7.1-1、T-7.2-1 | — |

- `tasks.md` で「テスト先行」が **unit または integration** のタスクは、2.1〜2.3 を除き、すべて1つ以上のテストIDが対応している。2.1〜2.3 は、tasks.md の「`test-design.md` が確認用スクリプトを対象外とした場合は、上の確認の撮影だけで確かめる」に従い、**対象外とした**（理由は上の表）。
- 後追いのテスト（T-9.2-1・T-9.3-1・T-11.1-1・T-11.2-1）は**書く方針**（`9.5` の手動点検に委ねない）。対応する文書のタスク（8.1・8.2）が「テスト先行: 対象外」で、完了までは RED のままになるため、テストを書くタスクを 8.1・8.2 の**後ろ**（9.5 の前）に置く。タスクの順への反映はメインが行う。

---

## 4. テストしないこと（理由）

- **見た目の好み・デザインの良し悪し**（HOMEの映画的な印象、章の絵の見え方、`DESIGN.md` との一致）: 自動で判定できない。`npm run visual -- --page HOME --steps 12` の撮影をメイン・オーナーが目で見る（T-3.1-1・T-6.5-2）。
- **実機のフレームレートと CPU の絞り**: 環境で値が変わる。7.5 は基準が未決のため値だけを測る（T-7.5-1）。13.1 の「実際に遅い端末で切り替わるか」は手動（T-13.1-7）。検出ロジック自体は、コマ数を差し替えた単体テスト（T-13.1-1〜5）で確かめる。
- **Lighthouse の性能・LCP・TBT・CLS（7.1・7.2）**: CI の3回の中央値で判定する手動（CI）項目（T-7.1-1・T-7.2-1）。ローカルの1回の計測は揺れ（刷新前0.37〜0.53）で判定にならないため、自動テストにしない。
- **外部サービスへの実送信**（Web3Forms 本番）: 行わない。偽の応答だけ（T-5.1-5 は手動でオーナー）。
- **`scripts/visual-check.mjs` のオプション**（2.1〜2.3）: 開発用コマンドで、関数を公開していない。タスクの確認の撮影で確かめる。
- **画像の絵柄そのものの比較（14.3）**: 位置・計算後スタイル・ファイルの同一性は T-14.1-3・T-14.2-2・T-14.3-1・T-4.3-2 で自動化した。`canvas`・3D・画像の絵柄と動きだけは、比較元の画像がリポジトリの外にあるため手動（T-14.3-2）。
- **素材のライセンス・課金・参考サイトの転用（9・10 の一部）**: 規約の判断は人（メインが一次情報で確かめる）。ファイルの有無や文言（T-9.2-1・T-9.3-1・T-10.2-1）だけを自動で確かめる。
- **ブラウザごとの違い**: ヘッドレス Chrome（puppeteer）だけ。Safari・Firefox は対象外（`sticky`・`clip` の未対応は T-13.4-1 の考え方で、機能の有無として確かめる）。
- **既存のテストの再設計**: `spa-navigation`・`flow-cycle` の既存テストは変えない。

---

## 5. 要件の網羅表（要件1.1〜15.2）

「—」はテストなし。自動はテストID、手動は理由つきで上の表にある。

| 要件 | テストID | 要件 | テストID |
|---|---|---|---|
| 1.1 | T-1.1-1、T-1.1-2、T-1.1-3、T-1.1-4、T-1.1-5 | 1.2 | T-1.2-1、T-1.2-2、T-1.1-4 |
| 1.3 | T-1.3-1、T-1.3-2 | 1.4 | T-1.4-1〜T-1.4-7、T-1.4-1m・T-1.4-2m・T-1.4-3m・T-1.4-5m |
| 1.5 | T-1.5-1、T-1.5-2、T-1.5-3、T-1.4-3、T-1.4-3m | 1.6 | T-1.6-1、T-1.6-2、T-1.6-3、T-1.6-4 |
| 1.7 | T-1.7-1、T-1.7-2、T-1.7-3 | 1.8 | T-1.8-1〜T-1.8-4、T-1.7-2、T-1.7-3 |
| 2.1 | T-2.1-1 | 2.2 | T-2.2-1〜T-2.2-5 |
| 3.1 | T-3.1-1（手動）、T-14.1-1 | 3.2 | T-3.2-1、T-3.2-2 |
| 3.3 | T-3.3-1、T-1.7-1 | 3.4 | T-3.4-1 |
| 4.1 | T-4.1-1、T-4.1-2、T-4.3-2 | 4.2 | T-4.2-1、T-4.3-2 |
| 4.3 | T-4.3-1、T-4.3-2 | 4.4 | T-4.4-1 |
| 4.5 | T-4.5-1、T-4.3-2 | 5.1 | T-5.1-1〜T-5.1-6 |
| 5.2 | T-5.2-1 | 6.1 | T-6.1-1〜T-6.1-4、T-2.2-2、T-2.2-3、T-2.2-4 |
| 6.2 | T-6.2-1、T-6.2-2、T-6.2-3 | 6.3 | T-6.3-1〜T-6.3-4 |
| 6.4 | T-6.4-1、T-6.4-2、T-6.4-3 | 6.5 | T-6.5-1、T-6.5-1m、T-6.5-2（手動）、T-1.4-2、T-1.4-2m |
| 6.6 | T-6.6-1、T-6.6-2、T-6.4-2 | 6.7 | T-6.7-1 |
| 6.8 | T-6.8-1（手動・CI） | 7.1 | T-7.1-1（手動・CI） |
| 7.2 | T-7.2-1（手動・CI）、T-7.2-2 | 7.3 | T-7.3-1、T-6.1-4 |
| 7.4 | T-7.4-1、T-7.4-2（手動） | 7.5 | T-7.5-1（手動・基準未決）、T-7.5-2〜T-7.5-5 |
| 7.6 | T-7.6-1（手動・CI）、T-7.4-2（手動） | 7.7 | T-7.7-1 |
| 7.8 | T-7.8-1 | 7.9 | T-7.9-1、T-10.1-1 |
| 8.1 | T-8.1-1、T-8.1-1m | 8.2 | T-8.2-1、T-8.2-2 |
| 8.3 | T-8.3-1、T-1.4-6 | 8.4 | T-8.4-1（手動） |
| 9.1 | T-9.1-1（手動） | 9.2 | T-9.2-1（後追い） |
| 9.3 | T-9.3-1（後追い） | 9.4 | T-9.4-1（手動） |
| 9.5 | T-9.5-1（手動） | 10.1 | T-10.1-1、T-10.1-2（手動） |
| 10.2 | T-10.2-1、T-10.1-2（手動） | 10.3 | T-10.2-1、T-10.3-1（手動） |
| 10.4 | T-10.4-1 | 10.5 | T-9.3-1（後追い）、T-10.1-2（手動） |
| 11.1 | T-11.1-1（後追い） | 11.2 | T-11.2-1（後追い） |
| 11.3 | T-11.3-1（手動） | 12.1 | T-12.1-1、T-12.1-2、T-2.2-2、T-2.2-3 |
| 12.2 | T-12.2-1、T-12.2-2 | 12.3 | T-12.3-1〜T-12.3-4 |
| 12.4 | T-12.4-1、T-12.4-2 | 12.5 | T-12.5-1、T-12.5-2、T-12.3-1、T-12.3-4 |
| 12.6 | T-12.6-1、T-12.6-2、T-1.2-2、T-1.3-2 | 13.1 | T-13.1-1〜T-13.1-7、T-13.1-6 |
| 13.2 | T-13.2-1、T-13.2-2 | 13.3 | T-13.3-1、T-13.3-2 |
| 13.4 | T-13.4-1、T-13.4-2 | 13.5 | T-13.5-1、T-13.5-2、T-13.5-3、T-6.2-2 |
| 14.1 | T-14.1-1、T-14.1-2、T-14.1-3、T-3.2-2 | 14.2 | T-14.2-1、T-14.2-2 |
| 14.3 | T-14.3-1、T-14.3-2（手動）、T-14.1-3 | 14.4 | T-14.1-1、T-14.4-1 |
| 14.5 | T-14.5-1（手動） | 15.1 | T-15.1-1、T-15.1-2 |
| 15.2 | T-15.2-1 | | |

- 受入基準73件のすべてに、少なくとも1つのテストか手動の行がある。
- ただし次は、自動テストでは**一部しか確かめられない**（残りは手動に委ねた）: 6.5（実際の絵の上の見え方）、7.1・7.2（Lighthouse は CI 手動）、7.5（基準が未決のため合否なし）、13.1（実機の遅さは手動）、9・10・11.3（人の判断）。

---

## 6. 集計

| レベル | 件数 | 備考 |
|---|---|---|
| 単体 | 18 | `home-cinema.js` の純関数・片付け・低fps検出、`particle-field`・`dream-city` の `still` |
| 複合 | 118 | うち、ファイルと git だけを読むもの（ブラウザ不要。レベル欄が「複合（ファイルのみ…）」）が14件。新規に追加したのは T-1.4-1m・1.4-2m・1.4-3m・1.4-5m・6.5-1m・8.1-1m・13.3-2 と、手動から自動へ切り替えた T-4.3-2・T-14.1-3・T-14.2-2・T-14.3-1 |
| 手動 | 20 | うち「手動（CI）」が4件（T-6.8-1・T-7.1-1・T-7.2-1・T-7.6-1）。T-14.3-2 は T-14.3-1 が見ない絵柄・動きの目視 |
| 合計 | 156 | 前回148件から +8（新規7＋T-14.3-2 の追加 1、手動→自動の4件は種別の移動） |

---

## 7. 次の一手
オーナー確認（とメインによる sdd-spec-reviewer のレビュー）の後、タスクごとに、上の「3. タスクとテストIDの対応」の担当（sdd-unit-tester / sdd-integration-tester）がテストを先に書き、RED を確かめてから sdd-implementer が実装する。

## 8. 不明点（オーナー・メインの判断が要るもの）
1. **単体テストが呼ぶ内部関数の公開**: `poseAt`・`validatePath`・章の道筋の表を、読み取り専用で `window.HomeCinema.poseAt` / `.validatePath` / `.chapters` として公開してよい前提で書いた（**既定は許可**）。設計の「外部への公開は `window.HomeCinema` だけ」を「読み取り用の3つを足す」と明記するよう、メインが sdd-design-writer に依頼する。名前はタスク6.1で確定。
2. **FrameGuard の定数名**: 暫定で `LOW_FPS_THRESHOLD`・`LOW_FPS_DURATION_MS`・`LOW_FPS_WARMUP_MS`。名前と取り方（ファイルの本文から正規表現で読む）をタスク6.4で確定する。13.1 の値は未決のまま、テストは定数を参照する。
3. **7.5 の合否**: 基準が未決のため、自動テストにしていない（T-7.5-1 は値だけの手動）。決定後に、テストを足すかをメインが判断。
4. **後追いのテスト**（T-9.2-1・T-9.3-1・T-11.1-1・T-11.2-1）は書く方針で決めた。8.x の完了まで RED のため、tasks.md の順を 8.x の後ろ（9.5 の前）に置くのをメインに依頼する。
5. **ローカルへの通信の遮断**が helper でできないため、T-1.6-2・T-1.6-3・T-5.1-3・T-5.1-4 は自前のページを開く。繰り返しが多ければ helper への追加（`open` の `blockLocal` のような選択肢）をメインが判断する（この文書では helper を変更しない）。
6. **T-1.6-4（演出中の例外）** は、GSAP の差し替えが難しければ手動へ降ろす。
7. **刷新前から出ている問題**（はみ出し・コンソールエラー）は、タスク1.4の記録を見て除外リストを作る。記録がなければ、最初の実行の結果をメインに報告して決める。

8. **指紋JSON（T-14.3-1）の生成環境**: 位置は書体に左右される。基準コミットの木から、Google Fonts が読める環境（CIと同じ Ubuntu）で1回作るのが望ましい。クラウド（CDN 不達）で作る場合は `meta.fontsLoaded: false` と記録し、位置の比較を外してスタイル・件数だけで比べる（1.9）。どちらにするかをメインが決める。代案: CI で基準コミットの木を worktree に取り出し、同じ環境でその場で指紋を作って比べる（JSON をコミットしない）。
9. **新しい補助ファイル**: `tests/helpers/open-no-load.mjs`・`tests/helpers/fingerprint.mjs` を新設する前提（既存の `browser.mjs` は変えない）。helper へ統合したいかをメインが判断する。
10. **`index.html` の切り出しの目印（`splitIndexHtml`）**: `<main data-screen-label="…">` の対応する閉じタグまでで切る前提。`index.html` の実際の構造と合うかは、テスト担当が確認し、違えば目印だけを直す。`ALLOWED_INDEX_EDITS` の中身はタスク5.1で確定する。