# 設計書: design-refresh（HOMEの映画的な見せ方）

> **設計はオーナー承認済み（2026-12-06）。** 2026-12-03に設計担当が作成し、sdd-spec-reviewer の指摘で3回改訂した。`spec.json` の `design.approved` は true。タスクは未承認で、実装コードは、タスクの承認まで書かない。
> **承認条件（満たし済み／継続）**: 「Phase 0 刷新前の実測」を先に行い、要件7.1（Lighthouse 各0.8以上）・7.2 の扱いはオーナーが実測を見て決める（2026-12-06のオーナー決定）。決まるまで、性能目標に関わるタスクは確定させない。現状の性能スコアは0.5で、HOMEの範囲の変更だけでは0.8に届かない見込みが高い（「Performance & Scalability」）。
> 要件で「（提案値）」とされた数値（7.2・7.4・7.5・12.2〜12.4・13.1）も、Phase 0 の実測と並べてオーナーが確定する。それまでは提案値を暫定の目標とする。
> 「（提案）」と書いた箇所は、オーナー確認事項（末尾）の既定案。別案が選ばれたら、その箇所だけを直す。調査の記録は `research.md` の「設計フェーズの調査」。

## Overview
**Purpose**: HOMEだけを、スクロールに合わせてカメラが進む・寄る・回り込む「映画的」な見せ方にする（方向性C）。動画ファイルは使わない。
**Users**: 採用・協業の関係者や知人が、PC（1440px）とスマホ（390px）でHOMEを読む。動きを減らしたい人・低スペック端末の人には、同じ内容の静止表示を出す。
**Impact**: `index.html` のHOMEの `<main>` を「章（チャプター）」の並びに組み替える。章ごとの背景の舞台だけを、既存の GSAP+ScrollTrigger でスクロールに合わせて動かす。本文・リンクは舞台の前面を普通にスクロールする。HOME以外の画面、`<head>`、ルーター、フォームには手を入れない。

### Goals
- HOMEの5つの章（PCは5、390pxは4）で、スクロール量だけで決まるカメラの動き（ズーム・横移動・左右の回り込み）を見せる
- 既定は静止表示とし、条件がそろい、ページの読み込みが終わってから演出を足す
- 動きの上限（画面1つ分でズーム2倍・回り込み45度、傾きなし、スクロール停止後0.5秒以内に停止）を実行時に守る
- スクロールと関係なく動く表示は、HOMEでは演出中も止めておく（提案）
- 新しい書体・色・画像・ライブラリを足さない

### Non-Goals
- HOME以外の画面の見た目・文言・動き（要件14）、`pages/` の個別ページの変更
- ヘッダー・ナビ・モバイルメニュー・フッターの変更（HOMEでも変えない）
- `<head>`（OGP・canonical・構造化データ・ファビコン・外部スクリプトの版）の変更
- 本文・文言の書き換え（新しく足す文言は「動きを止める」操作のラベルだけ）
- 実行基盤（`js/support.js` の React 18.3.1 読み込み）や GSAP の版の変更

## Boundary Commitments

### This Spec Owns
- HOMEの `<main data-screen-label="HOME">` の中のマークアップ（章の構成・舞台・本文の重ね方・「動きを止める」ボタン）
- HOMEの動きのモード判定（演出 / 静止）と、その理由の管理（`HomeMotionGate`。`index.html` の `Component` 内）
- HOMEのカメラ演出（`js/home-cinema.js` の `window.HomeCinema`）: 章ごとのカメラの道筋、ScrollTrigger の作成と片付け、章の長さの監視、上限の検査、描画の遅さの検出
- `particle-field` と `dream-city` に足す `still` 属性の振る舞い（属性がないときは今と同じ）
- `css/site.css` 末尾の「HOME刷新」ブロック（すべてのセレクタをHOMEの `<main>` の内側に限定）
- 確認用の `scripts/visual-check.mjs` のオプション追加、素材台帳 `docs/asset-licenses.md`、`DESIGN.md` のHOME方針の追記

### Out of Boundary
- 画面状態・`go()`・`pageFromHash()`・`popstate`・メニュー開閉（`spa-navigation`）。この仕様は `fx()` の呼び出しを差し替えるだけで、遷移の振る舞いは変えない
- お問い合わせの検証・送信（`contact-form`）
- `pages/japan-glow.html` を含む `pages/` の全ファイル（HOMEの iframe は親の側から一時停止するだけ）
- `journey-scene`・`flow-cycle` の実装、GOAL / VISION での `dream-city` の使われ方
- STORYのヒーロー演出（`heroSync`、`_heroST`、`_gsapWait`）
- `lighthouserc.json`・`.github/workflows/ci.yml` の閾値やジョブ構成
- 刷新後のHOMEを見たうえでの他画面への展開（別仕様）

### Allowed Dependencies
- 既存の GSAP 3.12.5 と ScrollTrigger 3.12.5（`<head>` で SRI つき・defer で読み込み済み。`window.gsap` と `window.ScrollTrigger` として参照するだけ）
- 既存のカスタム要素 `particle-field`・`journey-scene`・`dream-city`（属性経由でのみ操作する）
- ブラウザ標準: `matchMedia`、`IntersectionObserver`、`ResizeObserver`、`requestAnimationFrame`、`requestIdleCallback`（あれば）、`CSS.supports`、`sessionStorage`、`navigator.connection`（あれば）
- 依存の向き: マークアップの契約（`data-cine-*` 属性）← カスタム要素・CSS ← `HomeCinema` ← `HomeMotionGate`。`HomeCinema` は `Component` を参照せず、渡されたコールバックだけで結果を返す。カスタム要素はHOMEのことを知らない

### Revalidation Triggers
- `particle-field` / `dream-city` の `still` 属性の意味を変えたとき（`visual-effects` の要件と GOAL の `dream-city` を再確認）
- `fx()`・`go()` の呼び出し順や、`<sc-if>` によるHOMEの出し入れの仕組みを変えたとき（HOMEの初期化と片付けを再確認）
- ヘッダーの高さ（現在66px＋進捗バー2px＝68px）を変えたとき（舞台の位置と章の長さを再計算）
- GSAP / ScrollTrigger の版を変えたとき（`scrub` の意味と SRI を再確認）
- HOMEに画像・スクリプトを足したとき（転送量1.5MB・1ファイル1MB・素材台帳）
- `DESIGN.md` の色・書体・角丸・影のトークンを変えたとき

## Architecture

### Existing Architecture Analysis
- `index.html` 1枚のSPA。`js/support.js` が React 18.3.1 で `<x-dc>` を描画し、`<sc-if value="{{ isHome }}">` でHOMEの `<main>` を丸ごと出し入れする。HOMEを離れるとHOME内の要素はDOMから消え、カスタム要素は `disconnectedCallback` で止まる。戻ると新しい要素が作られる。
- `Component.fx()` は描画の更新のたびに呼ばれる（フォーム入力でも呼ばれる）。ページが変わったときだけ `this._pg` で初期化し直す。`homeReveal()` は、名前と違って表示中の**どの画面にも** translateY+blur の出現演出を付ける。`tag()` はHOMEのときだけ呼ばれ、各ブロックに `data-particle` を付けるが、HOMEの `particle-field` はスクロール連動（`scroll-driven`）ではないため使われていない。
- GSAP+ScrollTrigger はSTORYのヒーロー（`heroSync`）だけが使う。`this._heroST` を `isConnected` で検査して作り直し、GSAPを待つ間は `this._gsapWait` を使う。`onStoryResize` は幅が変わったときに `ScrollTrigger.refresh()` を呼ぶ。
- 現行HOMEで「動きを減らす」設定を守っていない箇所: `homeReveal()`、ヒーローのインライン `animation:riseIn`、`particle-field` の常時回転、`dream-city` のスクロール連動パン、`japan-glow` の iframe の無限アニメ。今回、HOMEに限って解消する。

### Architecture Pattern & Boundary Map
採用するのは、**章ごとの sticky 舞台に、本文を負のマージンで重ねる形（スクロールテリング）**。比較は `research.md`。

```mermaid
graph TB
    subgraph IndexHtml
        Router[Component router go fx]
        Gate[HomeMotionGate]
        Markup[HOME chapters markup]
    end
    subgraph Js
        Cinema[HomeCinema home-cinema js]
        Particle[particle-field]
        Dream[dream-city]
        Journey[journey-scene]
    end
    Gsap[GSAP ScrollTrigger existing]
    Css[site css HOME block]
    Frame[japan-glow iframe]

    Router --> Gate
    Gate --> Markup
    Gate --> Frame
    Gate --> Cinema
    Cinema --> Gsap
    Cinema --> Markup
    Css --> Markup
    Markup --> Particle
    Markup --> Dream
    Markup --> Journey
```

**Architecture Integration**:
- 選んだ型: カメラで動かすのは舞台（背景の絵）だけで、文字とリンクは文書の流れに置く。演出の有無で配置が同じなので、途中で静止へ切り替えても読んでいる位置が飛ばない（13.5）。STORYの `pin` 方式は、解除すると文書の高さが変わるため使わない。
- 責任の分け方: 「動かしてよいか」の判定と静止の適用は `HomeMotionGate`（`index.html`）が持つ。「どう動かすか」は `HomeCinema`（`js/home-cinema.js`）が持つ。カスタム要素は `still` 属性に従うだけ。
- 既存の型を守る: カスタム要素は属性で調整し、`customElements.get` で二重登録を防ぎ、画面外では止まる。GSAPのトリガーは `isConnected` で作り直しを検出する（`heroSync` と同じ型。ただしフィールドは別名にする）。CSSは `css/site.css` に集める。
- 新しい部品の理由: `js/home-cinema.js` は、HOMEの複数の章とGSAPをまたぐ調停役で、自己完結の演出（カスタム要素）にはならない。そのため別ファイルの小さなコントローラにし、演出可のときだけ後から読み込む（データ節約時は読み込まない。13.2）。
- ステアリング適合: ビルドなし、フレームワークなし、`const`/`let`、日本語コメント、SRIつきの既存CDNだけを使う。

### Technology Stack

| Layer | Choice / Version | Role in Feature | Notes |
|-------|------------------|-----------------|-------|
| Frontend | 素のHTML / CSS / JavaScript | 章のマークアップ、HOME限定のCSS、判定とコントローラ | 新しい依存なし |
| Frontend（演出） | GSAP 3.12.5 + ScrollTrigger 3.12.5（jsDelivr、SRIつき、既存） | 章の進み具合に合わせたカメラの `scrub` | 版とハッシュは変えない。ライセンスは**要確認**（素材台帳） |
| Frontend（演出） | 既存カスタム要素 `particle-field` / `journey-scene` / `dream-city` | 舞台の層 | `still` 属性を追加（`particle-field` と `dream-city` の2要素） |
| Runtime | `js/support.js`（React 18.3.1 UMD、既存） | 画面の描画 | 変更しない |
| 検証ツール | Node.js 22.22以上、puppeteer（pa11y経由で導入済み） | `visual-check.mjs` のオプション追加 | devDependencies は増やさない |

## File Structure Plan

### Directory Structure
```
js/
└── home-cinema.js        # 新規。window.HomeCinema（mount / unmount）。章のカメラ道筋の表、
                          # ScrollTrigger の作成と片付け、章の長さの監視、上限の検査、描画の遅さの検出。
                          # 演出可のときだけ読み込む
docs/
└── asset-licenses.md     # 新規。素材台帳（入手元・ライセンス名・無料であること・確認日）
```

### Modified Files
- `index.html`
  - HOMEの `<main data-screen-label="HOME">`（現行215〜342行）だけを章の構成に組み替える。文言・リンク先・画像・`alt` は変えない。「動きを止める」ボタンを最初の章に足す。ヒーローの見出し・青い線・リード文のインライン `animation:riseIn …` を外す（HOMEの範囲内の変更）
  - `Component` に `HomeMotionGate` のメソッド群、`state.homeMode`、`renderVals` の値（`homeMotionAttr`・`homeStillAttr`・`homeMotionToggleVisible`・`homeMotionPressed`・`toggleHomeMotion`）、待ち合わせ用のフィールド `_homeGsapWait`・`_homeIdle` を足す
  - `fx()` の `if (this.state.page === 'home') this.tag();` を `this.homeMotionSync();`（全ページで呼び、HOME以外では片付けだけをする）に差し替え、`tag()` は削除する（HOMEの `particle-field` は `data-particle` を使わないため。他の画面からは呼ばれていない）。**タスク化の注意**: `flattenScreenSections()` の直前のコメント（現行1806〜1808行「homeReveal()とtag()で一字一句同一の処理が重複していた…両メソッドから呼び出す」）が `tag()` に言及しているので、同じタスクで「homeReveal() から呼ぶ」に直す
  - `homeReveal()` の先頭に「表示中の画面がHOMEなら何もしない」判定を足す（HOME以外の画面の動きは変わらない）
  - `componentWillUnmount()` に `homeMotionTeardown()` を足す（`_homeGsapWait` と `_homeIdle` の解除、HomeCinema の unmount）
  - `<head>`（1〜117行）、HOME以外の `<main>`、ヘッダー、フッターは変えない
- `css/site.css` — 末尾に「HOME刷新」ブロックを追記する。すべてのセレクタを `[data-screen-label="HOME"]` の内側に限定し、`@media (prefers-reduced-motion: reduce)` と `@media (max-width: 760px)` もこのブロックの中に置く。既存のルールは変えない。HOME専用の既存パッチ（`home-hero-pad`・`particle-field-box`・`home-intro-row`）は、組み替えで使わなくなったものだけを削除する。削除前に、他の画面で使われていないことを検索で確かめる。`dream-city-wrap` は GOAL でも使うため残す
- `js/particle-field.js` — `still` 属性（`observedAttributes`）。振る舞いは StillAttribute のとおり（粒を目標位置に直接置いて1回描く。図形の生成後とリサイズのたびに描き直す）。あわせて `resize()` の寸法を `getBoundingClientRect()` から `offsetWidth` / `offsetHeight` に変える（祖先の transform の影響を受けないようにする。HomeCinema の「画素の上限」）
- `js/journey-scene.js` — 変えない（含む層を depth 0 にして変形させないため）
- `js/dream-city.js` — `still` 属性。振る舞いは StillAttribute のとおり（時間の自動再生・スクロール連動カメラ・CSSの無限アニメ `dcBreathe`・`dcDrift` を止める）。属性がない場合（GOAL / VISION）は今と同じ
- `scripts/visual-check.mjs` — 次のオプションを足す（**tasks の承認後のタスクで行う。Phase 0 では変えない**）
  - `--hash <page>`: ナビをクリックせず、`index.html#<page>` を直接開く（ディープリンクの確認にも使う）
  - `--height <px>`: ビューポートの高さ（既定は今と同じ900）。390px は `--height 844`、1440px は既定の900で確かめる
  - `--steps <n>`: ビューポート（幅×`--height`）のまま、ページ先頭から末尾までの等間隔の n 位置で、**画面1枚分ずつ**撮る。HOMEは舞台が `100svh` の sticky なので、今の「ビューポートをページ全体の高さに広げて全体を撮る」方式では舞台が1枚に伸びて意味のある画像にならない。HOMEは `--steps` で確かめる（他の画面は今の全体撮影のまま）
  - `--reduced-motion`: `prefers-reduced-motion: reduce` を模擬する
  - `--fps`: 一定速度でスクロールし、rAF の間隔からフレームレートの中央値と下位5%を出す
  - `--cpu-throttle <倍率>`: CPUを絞る
  - あわせて、`[home-cinema]` で始まる警告を「問題」として数える
- `DESIGN.md` — 追記と修正（要件11。内容は「DesignDocUpdate」）
- `docs/specs/visual-effects/requirements.md`・`design.md` — `still` 属性の追記（同じ作業の中で、要件担当と設計担当が改訂する。要件の「隣接する期待」）
- `docs/specs/design-refresh/research.md` — Phase 0 の実測値を記入する

## System Flows

### HOMEの動きのモード
```mermaid
stateDiagram-v2
    [*] --> Pending
    Pending --> Static: 理由が1つ以上ある
    Pending --> Waiting: 理由がない
    Waiting --> Loading: loadの後のアイドル時間
    Waiting --> Static: 待つ間に理由が生じた
    Loading --> Cinema: GSAPとhome-cinemaがそろいmount成功
    Loading --> Static: 4秒以内にそろわない または読み込み失敗
    Cinema --> Static: 理由が生じた ここでunmount
    Static --> Waiting: 再開の操作または設定オフで、残る理由がない
    Cinema --> [*]: HOMEを離れる ここでunmount
    Static --> [*]: HOMEを離れる
```
- `Pending`・`Waiting`・`Loading`・`Static` のHOMEは、すべて同じ見た目（マークアップの既定が静止表示）。判定や読み込みの途中で動くことはない。
- **静止へ移るときは必ず `unmount` し、再開するときは `mount` し直す**（`freeze` や `resume` は持たない）。`unmount` は層の変形を外して始点に戻すので、静止へ移っても本文の位置は変わらない（13.5）。
- **演出の途中で静止へ移るときの見え方（12.5・6.2）**: カメラが始点から離れた位置で変形を外すと、舞台の絵が一度に始点へ飛ぶ。これを「スクロール位置が少し変わっただけで場面が飛ぶ」動きにしないため、HOMEに残ったまま静止へ移るとき（止める操作・描画が遅い・動きを減らす設定・例外）は、`unmount(true)` で次の順に切り替える。(1) 舞台の層を不透明度0へ0.15秒で消す（舞台の背景は章の地の色なので、明るさの系統は変わらない。12.2） (2) 変形を外す (3) 不透明度1へ0.15秒で戻す。合計0.3秒以内の、不透明度だけの変化になる（6.2 の「0.3秒以内の明るさ・透明度の変化」に収まる）。動きを減らす設定がオンになった場合も、位置・大きさの変化は起きない。HOMEを離れるときの `unmount()` は、舞台ごとDOMから消えるため、この切替を挟まない。再開（「動きを止める」をもう一度押す、または「動きを減らす」設定がオフになる）では、残る理由がなければ `Waiting` に戻る。このとき `load` は済んでいて `js/home-cinema.js` も読み込み済みなので、アイドル時間を1回待ってすぐに `mount` する。`low-fps`・`error` など同じ訪問中は消えない理由が残っていれば、再開しない。
- **演出の開始はページの読み込みが終わった後**にする。`document.readyState === 'complete'` でなければ `load` を待つ。その後、`requestIdleCallback`（`timeout: 1500`）があれば空き時間を待ち、なければ `setTimeout` で300ms待つ。それまで `data-home-motion="static"` のままにする（7.2・7.3）。
- 静止の理由は `reduced-motion`・`save-data`・`unsupported`・`load-failed`・`user-stop`・`low-fps`・`error` の7つ。`power-saving` は、標準の検出方法がないため既定では使わない（提案。オーナー確認事項6）。`user-stop` と `low-fps` は `sessionStorage` に残し、同じタブを閉じるまで保つ（6.3・13.1）。`reduced-motion` は、その時点の設定から毎回求める。
- `Static` から戻れるのは、残る理由がなくなったときだけ。`low-fps`・`save-data`・`unsupported`・`load-failed`・`error` は、同じ訪問の間は消えない。

### HOMEに入る・離れる
```mermaid
sequenceDiagram
    participant R as Router
    participant G as HomeMotionGate
    participant C as HomeCinema
    participant S as ScrollTrigger
    R->>G: fx で homeMotionSync
    G->>G: HOMEのmainを探し 同じ要素なら何もしない
    G->>G: 理由を集める
    alt 理由がある
        G->>G: 静止のまま 理由をstateに反映
    else 理由がない
        G->>G: load後のアイドルを待つ _homeIdle
        G->>G: GSAPを最大4秒待つ _homeGsapWait
        G->>G: home-cinema js を一度だけ読み込む
        G->>C: mount root と onFallback
        C->>C: 章の長さを測り 短い章と上限超えの章を除く
        C->>S: 残った章ごとにscrubのトリガーを作る
        C->>C: mainのResizeObserverを始める
        C-->>G: true
        G->>G: state.homeMode を cinema にする data-home-motion は renderVals で反映
    end
    R->>G: 別の画面へ移ると homeMotionSync
    G->>G: 待ち合わせを取り消す
    G->>C: unmount
    C->>S: 作ったトリガー rAF Observer を片付ける
```
- `homeMotionSync()` は `fx()` から何度呼ばれても、HOMEの `<main>` 要素が同じで `isConnected` なら何もしない（入力のたびの再初期化を防ぐ）。
- HOMEを離れるとHOMEの `<main>` はDOMから消えるため、他の画面の表示が始まった時点でHOMEの舞台は存在しない（3.3）。`unmount` は、GSAPのトリガーなどDOMの外に残るものだけを片付ける。
- 戻ってきたときは新しい `<main>` なので最初から判定し直し、古いトリガーは残っていない（1.8）。
- 待ち合わせ（`_homeIdle`・`_homeGsapWait`）の途中でHOMEを離れたら取り消し、mount しない。mount の直前にも `root.isConnected` を確かめる。

## Requirements Traceability

| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1.1 | 下スクロールで演出が進む | HomeCinema, CineChapters | `ChapterSpec`、ScrollTrigger の `scrub` | 入る・離れる |
| 1.2 | 上スクロールで戻る | HomeCinema | 進み具合から姿勢を求める純関数 `poseAt` | — |
| 1.3 | 停止後0.5秒以内に止まる | HomeCinema | `scrub: 0.3`。カメラは進み具合だけで決まる | — |
| 1.4 | 文字・リンクが常に読める | CineChapters, HomeCineStyles | 本文は舞台の前面で流れる、文字の下地 | — |
| 1.5 | 入口を最後まで見ずに操作できる | CineChapters | ヘッダーのナビ（不変）、活動カード、CONTACTの導線 | — |
| 1.6 | 読み込み失敗時は静止 | HomeMotionGate | 既定が静止、`load-failed` | モード |
| 1.7 | HOME非表示中は描画停止 | HomeMotionGate, HomeCinema | `<sc-if>` で要素ごと消える、`unmount` | 入る・離れる |
| 1.8 | 戻ったとき二重に動かない | HomeMotionGate, HomeCinema | 要素の同一性と `isConnected`、`unmount` | 入る・離れる |
| 2.1 | 動画を使わない | CineChapters | `<video>` を置かない | — |
| 2.2 | 5秒超の自動の動きに止める操作 | StillAttribute, HomeMotionGate, MotionToggle | HOMEではスクロールと無関係な動きを常に止める（提案）。止める操作はカメラにも効く | — |
| 3.1 | 他画面は現行方針のまま | HomeCineStyles | CSSをHOME内に限定 | — |
| 3.2 | 他画面に大きな演出を足さない | HomeMotionGate | HOMEの `<main>` がないときは片付けだけ | — |
| 3.3 | 演出を他画面に持ち込まない | HomeMotionGate, HomeCinema | `unmount` | 入る・離れる |
| 3.4 | ナビの位置と操作を同じに | — | ヘッダーを変えない | — |
| 4.1 | head の値を変えない | — | `<head>` 1〜117行を変えない | — |
| 4.2 | OGP画像を変えない | — | `images/og-image.jpg` に触れない | — |
| 4.3 | sitemap・robots を変えない | — | 対象外のファイル | — |
| 4.4 | ハッシュURLの表示を変えない | VisualCheckOptions | `pageFromHash` を変えない、`--hash` で確認 | — |
| 4.5 | アイコンのURLを変えない | — | `<head>` を変えない | — |
| 5.1 | フォームを変えない | — | CONTACTの `<main>` と `send` を変えない | — |
| 5.2 | HOMEからCONTACTへの入口 | CineChapters | 終章の GET IN TOUCH（`goContact`）を残す | — |
| 6.1 | 動きを減らす設定で位置等を変えない | HomeMotionGate, StillAttribute, HomeCineStyles | `reduced-motion` の理由、`still`、`riseIn` の撤去、HOME限定の reduce メディアクエリ | モード |
| 6.2 | 同じ内容の静止表示、切替は即時か0.3秒以内 | CineChapters | 静止＝カメラの始点。舞台の絵は差し替えない | — |
| 6.3 | 止める操作で静止、訪問中保つ | MotionToggle, HomeMotionGate | `user-stop` を `sessionStorage` に保存 | モード |
| 6.4 | 止める操作を最初の画面に置く | MotionToggle | `<button aria-pressed>`。最初の画面の内容は CineChapters の表 | — |
| 6.5 | コントラスト AA（演出のどの位置でも） | HomeCineStyles | 文字の下地の最低不透明度 | — |
| 6.6 | キーボード操作と見えるフォーカス | MotionToggle, HomeCineStyles | `:focus-visible` のリング | — |
| 6.7 | 代替テキストと飾りの除外 | CineChapters | 内容の画像は既存の `alt`、飾りの層は `aria-hidden` | — |
| 6.8 | pa11y の件数を増やさない | VisualCheckOptions, 検証 | Phase 0 の件数と比較 | — |
| 7.1 | Lighthouse 各0.8以上 | 全体, 検証 | **承認条件**: Phase 0 の後にオーナーが扱いを決める | — |
| 7.2 | LCP 2.5秒・CLS 0.1・TBT 200ms（提案値） | CineChapters, HomeMotionGate | 演出は load 後のアイドルで開始、舞台の寸法をCSSで先に確定 | モード |
| 7.3 | 演出を待たず見出しとナビを表示 | CineChapters | 見出しは流れの中で最初から不透明（`riseIn` と `homeReveal` をHOMEで外す） | — |
| 7.4 | 演出用ファイル合計1.5MB以下（提案値） | HomeCinema | 新規は `js/home-cinema.js` だけ | — |
| 7.5 | PC 60fps・スマホ 30fps 目安（提案値） | HomeCinema, StillAttribute | transform だけを動かす、canvas は静止画を1回描くだけ、画素の上限 | — |
| 7.6 | 画像1ファイル1MB以下 | — | 新しい画像を足さない | — |
| 7.7 | 書体を増やさない | — | 書体の読み込みを変えない | — |
| 7.8 | ビルドなし・フレームワークなし | 全体 | 素のJS、動的な `<script>` の読み込み | — |
| 7.9 | 外部スクリプトは integrity つき | — | 新しい外部スクリプトなし（GSAPは既存のSRIのまま） | — |
| 8.1 | 1440/390で横はみ出しなし | HomeCineStyles, VisualCheckOptions | 舞台の `overflow:clip`、`--steps` | — |
| 8.2 | コンソールエラーなし | HomeCinema, HomeMotionGate | 例外は捕捉して `error` で静止、出すのは警告だけ | — |
| 8.3 | スマホでも同じ内容 | CineChapters | 同じマークアップ、CSSだけで並べ替え | — |
| 8.4 | 確認幅は1440と390 | VisualCheckOptions | `visual-check` の既定幅 | — |
| 9.1 | 素材は自作か確認済みの無料素材 | AssetLedger | 新規の素材なし、GSAPを台帳に記録（要確認） | — |
| 9.2 | 素材台帳 | AssetLedger | `docs/asset-licenses.md` | — |
| 9.3 | 未確認の素材は不採用・報告 | AssetLedger | 台帳の「未確認で不採用」 | — |
| 9.4 | 参考サイトから転用しない | 作業手順 | 既存の素材と自作だけ | — |
| 9.5 | 他サイトを再現しない | 作業手順 | 同上 | — |
| 10.1 | 課金のものを使わない | AssetLedger | 台帳の「無料であること」欄 | — |
| 10.2 | MotionSites を使わない | 作業手順 | — | — |
| 10.3 | 有料プロンプトを載せない | 作業手順 | — | — |
| 10.4 | 支払い・登録・ログインを求めない | CineChapters | そのような表示を置かない | — |
| 10.5 | 無料か不明なら使わない | AssetLedger | 9.3 と同じ | — |
| 11.1 | DESIGN.md にHOME方針 | DesignDocUpdate | 追記する節 | — |
| 11.2 | 他画面は現行方針と明記 | DesignDocUpdate | 同上 | — |
| 11.3 | 食い違いを残さない | DesignDocUpdate, 検証 | 仕上げの点検項目 | — |
| 12.1 | 1秒3回超の点滅なし | CineChapters, StillAttribute | 点滅する層を置かない | — |
| 12.2 | 25%以上の白黒切替を0.5秒以内にしない（提案値） | CineChapters | 章の中で明るさの系統を変えない（解釈はオーナー確認事項7） | — |
| 12.3 | 画面1つ分でズーム2倍・回転45度まで（提案値） | HomeCinema | `validatePath`、章の最小の長さ | — |
| 12.4 | 画面を傾けない（提案値） | HomeCinema | 姿勢の型にロールを持たない | — |
| 12.5 | 不連続な動きをしない | HomeCinema | 連続な補間、`validatePath` の連続性検査、短い章を除外 | — |
| 12.6 | スクロールより先回りしない | HomeCinema, StillAttribute | `scrub` は遅れて追うだけ、行き過ぎるイージングを使わない（対象の範囲はオーナー確認事項3） | — |
| 13.1 | 2秒以上20fps未満で静止 | HomeCinema, HomeMotionGate | `FrameGuard` から `onFallback('low-fps')` | モード |
| 13.2 | データ節約時は静止・演出用ファイルを読まない | HomeMotionGate | `save-data` の理由、`home-cinema.js` を読み込まない | モード |
| 13.3 | 省電力時は静止 | HomeMotionGate | 標準の検出方法がないため判定しない（2026-12-06オーナー決定） | モード |
| 13.4 | 描画機能がなければエラーなしで静止 | HomeMotionGate | `unsupported` の理由 | モード |
| 13.5 | 自動切替で位置と内容を変えない | HomeCinema, CineChapters | `unmount`: 変形を外して始点に戻すだけ、文書の高さは不変 | モード |
| 14.1 | 他画面を変えない | HomeCineStyles, HomeMotionGate, 検証 | HOME限定のセレクタと判定、前後比較 | — |
| 14.2 | `pages/` を変えない | HomeMotionGate | iframe は親から一時停止するだけ | — |
| 14.3 | 他画面の前後比較で同じ見た目 | VisualCheckOptions | Phase 0 の撮影と比較 | — |
| 14.4 | 共通部分の変化はHOMEだけ | — | 共通部分を変えない | — |
| 14.5 | 他画面への展開は別仕様 | — | Out of Boundary | — |
| 15.1 | 配色と書体を使い続ける | HomeCineStyles, CineChapters | DESIGN.md のトークンだけを使う | — |
| 15.2 | 新しい色・書体を加えない | HomeCineStyles, DesignDocUpdate | 文字の下地はクリームと濃紺のアルファ違いだけ | — |

## Components and Interfaces

| Component | Domain/Layer | Intent | Req Coverage | Key Dependencies (P0/P1) | Contracts |
|-----------|--------------|--------|--------------|--------------------------|-----------|
| CineChapters | マークアップ（`index.html` のHOME） | HOMEを章の並びにし、舞台と本文を重ねる | 1.4, 1.5, 2.1, 5.2, 6.2, 6.7, 7.3, 8.3, 10.4, 12.1, 12.2, 13.5 | HomeCineStyles (P0) | State（マークアップ契約） |
| MotionToggle | マークアップ＋`Component` | 「動きを止める」操作 | 2.2, 6.3, 6.4, 6.6 | HomeMotionGate (P0) | State |
| HomeMotionGate | `Component`（`index.html`） | 静止の理由を集めて反映し、演出可なら読み込み後に HomeCinema を始める | 1.6〜1.8, 2.2, 3.2, 3.3, 6.1, 6.3, 7.2, 13.1〜13.4, 14.1, 14.2 | HomeCinema (P0), StillAttribute (P0), GSAP (P1) | Service, State |
| HomeCinema | `js/home-cinema.js` | 章のカメラをスクロールに結び付け、章の長さ・上限・描画速度を見張る | 1.1〜1.3, 1.7, 1.8, 3.3, 7.4, 7.5, 8.2, 12.3〜12.6, 13.1, 13.5 | GSAP+ScrollTrigger (P0), CineChapters (P0) | Service, State |
| StillAttribute | `js/particle-field.js`・`js/dream-city.js` | `still` の間は動く描画をしない | 2.2, 6.1, 7.5, 12.1, 12.6 | なし | State（属性契約） |
| HomeCineStyles | `css/site.css` 末尾 | HOME限定の重ね方・舞台・文字の下地・reduce・390px | 1.4, 3.1, 6.1, 6.5, 6.6, 8.1, 14.1, 15.1, 15.2 | CineChapters (P0) | — |
| VisualCheckOptions | `scripts/visual-check.mjs` | 実測と確認の手段 | 4.4, 6.8, 7.1, 7.2, 7.5, 8.1, 8.2, 8.4, 14.3 | puppeteer (P1) | Batch |
| AssetLedger | `docs/asset-licenses.md` | 外部素材の記録 | 9.1〜9.5, 10.1〜10.5 | — | — |
| DesignDocUpdate | `DESIGN.md` | HOMEの新方針を正本に書く | 11.1〜11.3 | — | — |

### マークアップ

#### CineChapters（HOMEの章）

| Field | Detail |
|-------|--------|
| Intent | HOMEを章の並びにし、背景の舞台（カメラが動く）に本文（普通にスクロール）を重ねる |
| Requirements | 1.4, 1.5, 2.1, 5.2, 6.2, 6.7, 7.3, 8.3, 10.4, 12.1, 12.2, 13.5 |

**重ね方（マークアップ契約。属性名は固定）**
```
main[data-screen-label="HOME"][data-home-motion="{{ homeMotionAttr }}"]   ← renderVals で結び付ける。既定 "static"
  section[data-cine-chapter="<章ID>"][data-cine-tone="light|dark"]    ← position:relative
    div[data-cine-stage]          ← position:sticky; top:68px; height:var(--cine-stage-h);
                                     overflow:hidden; overflow:clip（hidden を先に書き、clip 未対応のブラウザでも切り抜く）。
                                     背景色は章の明るさの地の色（クリーム #FFFDF5 か 濃紺 #070B16）。舞台
      div[data-cine-cam]          ← position:absolute; inset:0; perspective:1200px; perspective-origin:50% 50%。
                                     自身は変形しない（transform を持たない）。カメラの「レンズ」
        div[data-cine-layer][data-depth="0〜1"]   ← cam の直下の子。変形を受けるのは層だけ。飾りの層は aria-hidden="true"
    div[data-cine-steps]          ← 本文。position:relative; z-index:1; pointer-events:none;
                                     margin-top:calc(-1 * var(--cine-stage-h)); min-height:var(--cine-len)
      a, button                   ← pointer-events:auto（本文の中のリンクとボタンだけ操作を受ける）
  section[data-cine-rest="works|contact"]   ← 舞台なしの章（普通のブロック）
```
- **変形と奥行きの置き場所（1つの方式に統一）**: `perspective` は `[data-cine-cam]` に置き、変形（`translate3d`・`scale`・`rotateY`）は、その**直下の子である層** `[data-cine-layer]` にだけ与える。`perspective` は直下の子の3D変形にしか効かないため、層を cam の直下に置くことが条件になる。層の中身は平面のまま扱い、入れ子の3D変形はしないので、`transform-style: preserve-3d` は使わない（舞台の `overflow:clip` で3Dが平らになる影響も受けない）。cam 自身と舞台は変形しない。`rotateZ`（傾き）と `rotateX` は使わないので、水平線は傾かない（12.4）。上限（12.3）は depth=1 の層の値で検査する（depth が小さい層の変化はそれより小さい）。
- **層と、層の中の要素を書き分ける**: 層 `[data-cine-layer]` はすべて `position:absolute; inset:0`（舞台と同じ寸法）。canvas 演出は層の中に置く要素で、寸法は層とは別に決める（`particle-field` は層の中の約560×560pxの箱、`journey-scene` は層の中で舞台の幅の78% × 舞台の高さ、`dream-city` は層いっぱい）。canvas の実画素数は、この**要素（箱）の寸法**で決まる。
- **層ごとの depth と変形の原点**（既定値。`data-depth` と CSS の `transform-origin` で与える）

| 章 | 層 | depth | transform-origin |
|---|---|---|---|
| `prologue` | 放射グラデーション | 0.3 | 50% 50% |
| `prologue` | `particle-field` の箱を含む層 | 0.6 | 50% 50% |
| `intro` | `journey-scene` を含む層・左→右グラデーション | **0（変形しない）** | — |
| `intro` | 丸写真の層 | 1 | 50% 50% |
| `setback` | 挫折のイラストの層 | 1 | 50% 50% |
| `vision` | 日本地図の iframe の層 | 1 | 50% 50% |
| `city` | `dream-city` の層 | 1 | **100% 100%（右下）** |

- `journey-scene` の層を depth 0 にするのは、`journey-scene.js` の `resize()` が `getBoundingClientRect()`（祖先の transform を含む寸法）で canvas の大きさを決めるため。変形しなければ、今のコードのままで寸法は正しい。`journey-scene.js` は変えない。
- 本文 `[data-cine-steps]` は舞台の全面に重なるので、`pointer-events:none` にして舞台の操作（`dream-city` の時間帯ダイヤルなど）を妨げない。本文の中のリンクとボタン（活動カード、GET IN TOUCH、動きを止める）だけ `pointer-events:auto` にする。文字の選択は本文の上でできなくなるが、リンクとボタンの操作とキーボード操作には影響しない。
- `--cine-stage-h: calc(100svh - 68px)`（未対応のブラウザは `100vh` で代用）。68px は、sticky のヘッダー66pxと進捗バー2pxの合計。
- 本文 `[data-cine-steps]` は負のマージンで舞台の上に重なる。章の高さは本文の高さ（`min-height` 以上）になる。舞台が固定される区間（以下「章の行程」）は「章の高さ − 舞台の高さ」。
- 静止表示は、変形なし＝カメラの始点。どの章も、始点で全ての層が見えるように組む。静止時に舞台の絵を差し替えることはない（6.2）。演出の有無で配置は同じ（13.5）。

**章の構成と長さ**（文言・リンク・画像は現行HOMEのものをそのまま、同じ順番で移す。数値は暫定で、上限（12.3）の範囲で実装時に調整し、`validatePath` で検査する）

| 章ID | 明るさ | 舞台の層（既存素材のみ） | 本文 | 章の最小の長さ `--cine-len`（1440 / 390） | 章の行程の目安 | カメラの道筋（始点は恒等姿勢） |
|---|---|---|---|---|---|---|
| `prologue` | クリーム | 現行の放射グラデーション（CSS）、`particle-field` | 「Drive」・青い線・リード文・**動きを止める** | 200svh / 180svh | 約1.0画面 / 約0.9画面 | 寄る: ズーム1→1.6、上へ少し移動 |
| `intro` | 濃紺 | `journey-scene`（静止画のまま）、現行の左→右グラデーション、自己紹介の丸写真 | 「はじめまして。」・本文4段落・「My Journey, My Story.」 | 260svh / 300svh | 約1.6 / 約2.1 | 横へ進む: x 0→−8%、ズーム1→1.15 |
| `works`（舞台なし） | クリーム | — | 「これまでの活動」と3枚のカード（リンク） | — | — | なし（演出時だけ不透明度の出現演出） |
| `setback` | クリームの濃淡 | 挫折のイラスト（既存、`alt` 付き） | 「自分を変えた、挫折。」と本文 | 200svh / 200svh | 約1.0 / 約1.1 | 回り込み: 向き 0→−20度、ズーム1→1.5 |
| `vision` | クリーム | 日本地図の iframe（`pages/japan-glow.html`、変更なし） | 「地域創生」と一文 | 200svh / 200svh | 約1.0 / 約1.1 | 寄る: ズーム1→1.3、向き 0→10度 |
| `city` | 濃紺 | `dream-city`（`still` のまま。提案） | なし | 300svh / 舞台なし | 約2.0 / — | 寄る（ズームだけ）: ズーム1→1.25、原点は右下、移動と向きの変化はなし。390pxでは3:2の通常ブロック（演出なし。HomeCineStyles） |

- `city` の右下の操作パネル（`dream-city` の `.dpanel`。`right:24px; bottom:24px`）が舞台の外に出ないことの計算: 層の原点を右下（100% 100%）にしてズームだけをかけると、右下の角は動かない。パネルの右端と下端の舞台の角からの距離は 24px × 1.25 = 30px になり、パネル自体の大きさ（幅約200px × 高さ約78px）は 1.25倍の約250px × 98px になる。どちらも舞台（1440×832）の内側に収まる。移動（x, y）と回り込み（yaw）を加えると角が動くため、`city` では使わない。
| `contact`（舞台なし） | クリーム | — | 「CONTACT」と GET IN TOUCH | — | — | なし |

- 章の行程が短すぎると、ScrollTrigger の開始と終了が一致して進み具合が0→1に飛ぶ。そのため、章の行程が **0.8画面未満の章は演出しない**（HomeCinema が実測して除外する）。表の `--cine-len` は、この条件を両方の幅で満たす値にしている。本文が長い章は、本文の高さが `--cine-len` を超えるので行程は長くなる。
- 明るさの系統は章の中で変えない。クリームと濃紺は、章の境目が普通にスクロールして入れ替わるだけ（12.2。解釈はオーナー確認事項7）。
- 動画（`<video>`）と点滅する層は置かない（2.1・12.1）。支払い・登録・ログインを求める表示も置かない（10.4）。

**最初の画面に入るもの**（6.4・7.3）

| 幅 | ビューポート | 最初の画面に入るもの |
|---|---|---|
| 1440px | 1440×900 | ヘッダー（68px）。`prologue` の舞台（右に `particle-field`、背景にグラデーション）。本文の左列に「Drive」・青い線・リード文・**動きを止める**（本文は舞台の上端から縦中央付近に置き、ボタンの下端は画面の上から約620px） |
| 390px | 390×844 | ヘッダー（68px）。`prologue` の舞台（`--cine-stage-h` = 844−68 = 776px）の上側約40%に `particle-field` の帯。舞台の上端から約45%の位置から本文（文字の下地つき）として「Drive」・青い線・リード文・**動きを止める**（ボタンの下端は画面の上から約700px） |

- 見積もりは Phase 1 の `--steps` の撮影で確かめ、外れたら本文の上の余白だけを調整する。

**その他の約束**
- 内容を持つ画像（丸写真・挫折のイラスト・活動カードの3枚）は既存の `alt` を保つ。飾りの層（グラデーション、`particle-field`、`journey-scene`）の親には `aria-hidden="true"` を付ける（6.7）。
- 見出し・本文・リンクは `[data-cine-steps]` の中に置き、舞台より前面にする。最初の見出し「Drive」とヘッダーは、演出の判定を待たずに最初から不透明で表示する。そのため、ヒーローのインライン `animation:riseIn …` を外し、`homeReveal()` もHOMEでは動かさない（7.3・6.1）。
- 舞台の寸法はCSSで先に決める（`--cine-stage-h`、層は `inset:0`）。演出の読み込みでレイアウトは動かない（7.2 の CLS）。
- `particle-field` と `dream-city` の `still` は、`renderVals` の値 `homeStillAttr` に結び付ける（`still="{{ homeStillAttr }}"`。後述の MotionToggle と HomeMotionGate）。

**Implementation Notes**
- Integration: 現行の `data-patch`（`home-hero-pad`・`particle-field-box`・`home-intro-row`）は、組み替え後も使うものだけを残す。
- Validation: `--steps 12` で各章の途中の画面を撮り、文字が隠れていないこと、はみ出しがないことを見る。
- Risks: カメラで拡大すると canvas はぼやける。静止＝変形なしを守るため、事前に大きく配置して縮めておく方式は取らない。ぼやけを抑える方法は、`particle-field` を含む層の depth を0.6にする（実効の拡大は1.36倍まで）ことと、`journey-scene` を含む層を depth 0（変形しない）にすることに限る。canvas の寸法の決め方は HomeCinema の「画素の上限」。

#### MotionToggle（動きを止める）

| Field | Detail |
|-------|--------|
| Intent | HOMEのカメラ演出を止める・再開する |
| Requirements | 2.2, 6.3, 6.4, 6.6 |

- 置き場所: 第1章 `prologue` のリード文の直下。最初の画面に入ることは CineChapters の表のとおり。
- 形: `<button type="button" aria-pressed="{{ homeMotionPressed }}">動きを止める</button>`。**ラベルは「動きを止める」で固定し、状態は `aria-pressed` だけで伝える**（押されている＝止まっている）。読み上げ名は「動きを止める」、状態は「押されています／押されていません」と読まれる。見た目では、押された状態のときに枠を Action Blue（#3B82C4）、文字を Action Blue Deep（#2A6BA6）にし、アイコン（`aria-hidden`）を一時停止から再生の形に替える。
- 表示の条件: `<sc-if value="{{ homeMotionToggleVisible }}">`。静止の理由が「なし」か `user-stop` だけのときに表示する。それ以外の理由（動きを減らす設定・データ節約・未対応・読み込み失敗・描画が遅い・例外）で静止しているときは止めるものがないため、表示しない（提案。オーナー確認事項4）。
- 見た目（`DESIGN.md` に `motion-toggle` として追記）: 高さ44px以上のタップ領域、1px hairline の枠、`{rounded.pill}`、Zen Kaku Gothic New 13px、Ink の文字。hover と押された状態の文字は **Action Blue Deep（#2A6BA6）**（13pxの小さい文字のため。Action Blue は #FFFDF5 の上で約3.6:1で AA に届かない。DESIGN.md の Colors の規則どおり）。**Action Blue（#3B82C4）は枠とフォーカスリングだけ**に使う。静止時の影はなし。
- 押すと `toggleHomeMotion` を呼ぶ。止めるときは `user-stop` を足して HomeCinema を unmount し、`state.homeMode` を static にする（`aria-pressed="true"`）。再開するときは `user-stop` を外し、残る理由がなければ状態図の `Waiting` から mount し直す（`aria-pressed="false"`）。`low-fps` など消えない理由が残っているときは、再開せずにボタンを隠す。
- `renderVals` に足す値:

| 値 | 型 | 意味 |
|---|---|---|
| `homeMotionAttr` | `'static' \| 'cinema'` | HOMEの `<main>` の `data-home-motion`。`state.homeMode` から求める（DOMを直接書き換えない） |
| `homeStillAttr` | `'' \| null` | `still` 属性の値。`''` で付き、`null` で外れる。既定案(a)では常に `''` |
| `homeMotionToggleVisible` | boolean | ボタンを表示するか |
| `homeMotionPressed` | `'true' \| 'false'` | `user-stop` のとき `'true'` |
| `toggleHomeMotion` | `(e?: Event) => void` | 止める（`user-stop` を足して unmount）／再開する（`user-stop` を外し、残る理由がなければ mount し直す）。`e` があれば `preventDefault()` |

- `data-home-motion` と `still` はどちらも `renderVals` の値で結び付け、React が描画するたびに同じ値になるようにする（要素が作り直されても食い違わない）。DOMを直接書き換えるのは、HomeCinema が層に与える `transform`・`will-change` と、`works` の `data-cine-in` だけ。

### HOMEの動きの判定

#### HomeMotionGate

| Field | Detail |
|-------|--------|
| Intent | HOMEを静止にする理由を集めて反映し、理由がなければ読み込み後に HomeCinema を始める |
| Requirements | 1.6, 1.7, 1.8, 2.2, 3.2, 3.3, 6.1, 6.3, 7.2, 13.1, 13.2, 13.3, 13.4, 14.1, 14.2 |

**Responsibilities & Constraints**
- HOMEの `<main>` がDOMにないときは、自分が始めた待ち合わせと HomeCinema の片付けだけをする（他の画面には一切作用しない。3.2・14.1）。
- **スクロールと関係なく動く表示は、HOMEでは演出中も止めておく（提案・既定案(a)）**。対象は `particle-field` の回転と図形の切替、`dream-city` の時間の自動再生とスクロール連動パン、日本地図の iframe の `ripple`・`breathe`。カメラの動きは HomeCinema の `scrub` だけに一本化する。このため、HOMEには「スクロールと無関係に5秒を超えて自動で動く表示」がなくなる（2.2 の条件に当たらない）。12.6 の「先回りしない」の対象をカメラに限ると解釈して、これらを演出中に動かす案(b)は、オーナー確認事項3。
  - (a) では `homeStillAttr` は常に `''`。(b) を選んだ場合は、`state.homeMode` が `cinema` のとき `null` にする（`renderVals` の1か所だけを直す）。
- `still` の結び付け: React（DCランタイム）が `x-import` の属性として `still` を描画する。実装の最初に、値が `null` のとき属性が外れることを確かめる。外れない場合は代わりに、`homeMotionSync()` の中で HOME内の `particle-field`・`dream-city` に `toggleAttribute('still', on)` を毎回かけ直す方式にする（要素が作り直されても、次の `fx()` で同期し直せる）。
- 日本地図の iframe の一時停止: `pages/japan-glow.html` は変えない。親の側から、同一オリジンの `contentDocument` に `* { animation-play-state: paused !important; }` のスタイルを1つ足す。iframe の読み込み前なら `load` を待つ。アクセスできないとき（`file://` など）は何もせず、`[home-cinema]` の警告だけを出す（扱いはオーナー確認事項5）。既定案(a)では、HOMEにいる間は常に一時停止する。
- 判定の材料（同期で取れるもの）:
  - `reduced-motion`: `matchMedia('(prefers-reduced-motion: reduce)')`。`change` を購読し、オンになったら即座に unmount して静止にする。オフになったら、残る理由がなければ `Waiting` から mount し直す
  - `save-data`: `navigator.connection && navigator.connection.saveData === true`
  - `unsupported`: `IntersectionObserver`・`ResizeObserver`・`requestAnimationFrame`・`CSS.supports('transform', 'translate3d(0,0,0)')`・`CSS.supports('position', 'sticky')` のいずれかがない
  - `user-stop`・`low-fps`: `sessionStorage` のキー `homeMotion:v1`（JSON）。読み書きできないときは `Component` のフィールドに持つ（同じタブで画面を移っても保つ）
- 理由がないときの開始手順: (1) `load` の後、`requestIdleCallback`（`timeout: 1500`）か `setTimeout(300)` を待つ（ハンドルは `_homeIdle`） (2) GSAP と ScrollTrigger を最大4秒、120msおきに確かめる（タイマーは `_homeGsapWait`。STORYの `_gsapWait` とは別名） (3) `js/home-cinema.js` を動的な `<script>` で一度だけ読み込む (4) `HomeCinema.mount` を呼ぶ。(2)(3) がそろわなければ `load-failed`。
- `componentWillUnmount()` と HOMEを離れたときに、`_homeIdle`（`cancelIdleCallback` か `clearTimeout`）と `_homeGsapWait`（`clearInterval`）を解除し、HomeCinema を unmount し、`matchMedia` の購読を外す。

**Dependencies**
- Inbound: `Component.fx()` — 描画の更新のたび（P0）
- Outbound: HomeCinema — 演出の開始と片付け（P0）／StillAttribute — 静止の結び付け（P0）
- External: GSAP 3.12.5 / ScrollTrigger（既存の `<head>` での読み込み）（P1）

**Contracts**: Service [x] / State [x]

##### Service Interface
```typescript
type HomeStillReason =
  | 'reduced-motion' | 'save-data' | 'unsupported'
  | 'load-failed' | 'user-stop' | 'low-fps' | 'error';
  // 'power-saving' はオーナー確認事項6で「判定する」と決まった場合にだけ足す

type HomeMotionMode =
  | { mode: 'cinema' }
  | { mode: 'static'; reasons: HomeStillReason[] };

// index.html の Component に足すメソッド（JSで実装する。型は契約を示すための記述）
interface HomeMotionGate {
  homeMotionSync(): void;                     // fx() から毎回呼ぶ。冪等
  homeMotionReasons(): HomeStillReason[];     // 同期で取れる理由と保存済みの理由
  applyHomeStatic(reasons: HomeStillReason[]): void;  // state.homeMode を static に、HomeCinema を unmount
  startHomeCinema(root: HTMLElement): void;   // load後のアイドル→GSAP待ち→読み込み→mount
  toggleHomeMotion(e?: Event): void;          // MotionToggle から呼ぶ。e があれば preventDefault
  homeMotionTeardown(): void;                 // HOMEを離れたとき・componentWillUnmount
}
```
- Preconditions: `homeMotionSync` は、`document.querySelector('main[data-screen-label="HOME"]')` が見つかったときだけ判定する。
- Postconditions: 理由が1つ以上あるとき、`data-home-motion="static"` で、HomeCinema は mount されていない。理由がなく mount が成功したときだけ `data-home-motion="cinema"`。
- Invariants: **同時に mount されている HomeCinema は高々1つ**で、mount されているのは `state.homeMode` が `cinema` の間だけ。静止へ移るたびに unmount し、再開のたびに mount し直す（同じ `<main>` で何度繰り返してもよい。mount の前には必ず unmount 済みであることを確かめる）。`fx()` からの呼び出しだけでは mount し直さない（同じ `<main>` で `isConnected` なら何もしない）。HOMEにいないとき、HomeCinema は mount されておらず、待ち合わせも残っていない。

##### State Management
- State model: `this._home = { root: HTMLElement | null, loading: boolean }`、`state.homeMode: HomeMotionMode`（ボタンの表示と `homeStillAttr` の計算に使う）、`this._homeIdle`、`this._homeGsapWait`。保存: `sessionStorage['homeMotion:v1'] = {"userStop": boolean, "lowFps": boolean}`。
- Persistence & consistency: `reduced-motion`・`save-data`・`unsupported` は保存せず、毎回求める。保存するのは `user-stop` と `low-fps` だけ。
- Concurrency strategy: 待ち合わせの途中でHOMEを離れたら取り消す。mount の直前に `root.isConnected` を確かめる。

**Implementation Notes**
- Integration: `homeReveal()` の先頭で、表示中の画面がHOMEなら戻る。HOMEの出現演出は HomeCinema と HomeCineStyles が持つ。
- Validation: `--reduced-motion` の撮影で、HOME内の `[data-cine-layer]` に恒等でない transform（`none` 以外で、単位行列でもないもの）がないこと、`still` が付いていることを確かめる。
- Risks: `fx()` は入力のたびに呼ばれる。`homeMotionSync()` の処理の順番は次のとおり。(1) `still` を `renderVals` で結び付けられなかった場合の代わりの同期（HOME内の `particle-field`・`dream-city` への `toggleAttribute`）を**最初に**行う（React が要素を作り直していても毎回そろう。値が同じなら属性は書き換えない） (2) `root === this._home.root && root.isConnected` なら、ここで戻る (3) 新しい `<main>` のときだけ判定と開始手順に進む。
- `setState` は、値が変わるときだけ呼ぶ（`state.homeMode` の mode と理由の並びが同じなら呼ばない）。`fx()` は `componentDidUpdate` からも呼ばれるため、同じ値で `setState` すると更新が繰り返されるおそれがある。

### HOMEのカメラ演出

#### HomeCinema（`js/home-cinema.js`）

| Field | Detail |
|-------|--------|
| Intent | 章ごとのカメラの道筋をスクロールの進み具合に結び付け、章の長さ・上限・描画速度を見張る |
| Requirements | 1.1, 1.2, 1.3, 1.7, 1.8, 3.3, 7.4, 7.5, 8.2, 12.3, 12.4, 12.5, 12.6, 13.1, 13.5 |

**Responsibilities & Constraints**
- 演出する章ごとに ScrollTrigger を1つ作る。`trigger` は章、`start: 'top 68px'`（舞台が固定され始める位置）、`end` は関数 `() => '+=' + (章の高さ − 舞台の実測の高さ)`（`invalidateOnRefresh: true`）、`scrub: 0.3`、`pin` は使わない。`scrub` が遅れて追う値は、章ごとの小さなオブジェクト `{ p: 0 }` を `p: 1` へ動かす `ease: 'none'` のトゥイーン（`gsap.to(proxy, { p: 1, ease: 'none', scrollTrigger: {…} })`）で作る。トゥイーンの `onUpdate` で `poseAt(spec, proxy.p)` を呼び、`[data-cine-cam]` の直下の層に transform を与える。イージングは `poseAt` の中の smoothstep だけにし、GSAP 側では付けない（二重にかけない）。
  - `end: 'bottom bottom'` を使わない理由: 舞台の高さは `100svh − 68px` で、舞台の下端は「小さいビューポート」の下端に合う。スマホでアドレスバーが隠れてビューポートが `100lvh` まで伸びると、`bottom bottom`（章の下端＝ビューポートの下端）は舞台の固定が外れるより（lvh − svh）だけ後になる。そのため、舞台がスクロールで流れ始めた後も進み具合が進んでしまう。終わりの位置は、舞台の実測の高さから求めて固定が外れる位置にそろえる。
- **短い章の除外**: mount の時点と大きさが変わるたびに、各章の行程を `章.offsetHeight − 舞台.offsetHeight`（どちらも実測）で測り、`viewportsPerChapter = 行程 ÷ window.innerHeight` とする（`end` の式と同じ実測値を使う）。390px の `city` は舞台が sticky でなく章と同じ高さなので、行程は0になり、ここで自動的に除外される。行程が0.8画面未満の章はトリガーを作らず（作っていれば kill して変形を外し）、静止のまま残す。これで開始と終了の一致による0→1の飛びを防ぎ、`viewportsPerChapter` が0に近い誤判定も起きない（12.5）。
- `scrub: 0.3` は「スクロールに0.3秒で追いつく」設定で、停止後0.5秒以内に止まる（1.3）。先回りはしない（12.6）。行き過ぎて戻るイージング（back・elastic）は使わない。
- 姿勢は進み具合だけの関数で、時間では動かない（スクロールしていない間にカメラは動かない。1.3・12.6）。上へスクロールすると同じ関数で戻る（1.2）。
- 動かすのは層の `transform` だけ（`works` の出現演出だけ `opacity`）。`will-change: transform` は、画面に入っている章の層にだけ付け、外れたら外す（7.5）。
- **大きさの監視**: HOMEの `<main>` を `ResizeObserver` で見る。変化があれば rAF でまとめ、最後の変化から200ms後に1回だけ `ScrollTrigger.refresh()` を呼び、章の行程の再計測と `validatePath` の再検査をする（画像の読み込みや回転で章の高さが変わる場合に対応する。幅の変化は既存の `onStoryResize` も refresh するが、二重になっても結果は同じ）。
- 舞台のない章 `works` の出現演出: `IntersectionObserver` で画面に入った子要素に `data-cine-in` を付け、CSS で不透明度0→1だけを見せる。位置は動かさないので、途中で `unmount()` しても本文の位置は変わらない（13.5）。`unmount()` は出現演出の途中の要素も不透明度1に戻す。不透明度0にするのは mount の時点で画面より下にある要素だけ（最初から見えている要素は消さない）。静止のときは何もしない。
- `ScrollTrigger.config({ ignoreMobileResize: true })` は STORY と同じ値なので、mount 時に設定してよい（既存の振る舞いは変わらない）。
- コンソールの「エラー」は出さない。例外は捕捉して `onFallback('error')` を呼び、`[home-cinema]` で始まる `console.warn` だけを出す（8.2）。

**画素の上限**（7.5）
- 既定案(a)では、HOMEの canvas（`particle-field`・`journey-scene`）は静止画を1回描くだけで、毎フレームの描画はない。毎フレームの負荷は、変形した層の合成だけになる。
- 1つの舞台で変形する層は3枚まで、層の面積の合計は舞台の面積の3倍まで。
- canvas の解像度は、既存の上限（`particle-field` は devicePixelRatio 1.5、`journey-scene` は1.6）のまま変えない。
- canvas の寸法は、canvas を持つ**要素（箱）のレイアウトの寸法**で決め、祖先の transform の影響を受けないようにする。カメラの拡大は合成時の引き伸ばしで、画素は増えない。事前に大きく配置しておくことはしない（静止＝変形なしと矛盾させない）。
  - 既存コードの事実: `particle-field.js` の `resize()`（91〜99行）と `journey-scene.js` の `resize()` は `getBoundingClientRect()` で寸法を取る。これは祖先の transform（カメラの拡大）を含んだ寸法になる。
  - `particle-field`: `still` の改修と同じタスクで、`resize()` の寸法を `this.offsetWidth` / `this.offsetHeight`（transform を含まないレイアウトの寸法）に変える。変形していない要素では値は同じなので、今の見え方は変わらない（`particle-field` を使うのはHOMEだけ）。
  - `journey-scene`: コードを変えず、含む層を depth 0（変形しない）にすることで、`getBoundingClientRect()` のままでも寸法が正しくなるようにする。
- 実画素数（要素の幅 × 高さ × devicePixelRatio の上限²）の上限:
  - `particle-field` の箱は 1440px で約560×560px（×1.5² ≈ 0.71M画素）、390px で約390×310px（×1.5² ≈ 0.27M画素）。1440px で100万画素、390px で50万画素を超えない。
  - `journey-scene` の要素は現行と同じ寸法（舞台の幅の78% × 舞台の高さ、×1.6²。1440×900では約1123×832×2.56 ≈ 2.4M画素）で、増やさない。
- ぼやけは depth で抑える: `particle-field` を含む層は depth 0.6（`prologue` のズーム1.6でも実効1.36倍）。`journey-scene` を含む層は depth 0 で拡大しない。

**Dependencies**
- Inbound: HomeMotionGate — mount / unmount（P0）
- Outbound: なし（`Component` を参照しない。結果は `onFallback` で返す）
- External: `window.gsap`・`window.ScrollTrigger`（P0）

**Contracts**: Service [x] / State [x]

##### Service Interface
```typescript
interface CameraPose {
  x: number;     // 舞台の幅に対する横移動（%）。depth=1 の層に対する値
  y: number;     // 舞台の高さに対する縦移動（%）
  zoom: number;  // 1 以上。depth=1 の層の拡大率
  yaw: number;   // 左右の回り込み（度）。ロール（画面の傾き）は型に持たない（12.4）
}
interface CameraKey extends CameraPose { at: number }   // at: 章の進み具合 0〜1、昇順
interface ChapterSpec {
  id: 'prologue' | 'intro' | 'setback' | 'vision' | 'city';
  keys: CameraKey[];      // 先頭は at=0 で恒等姿勢 {x:0,y:0,zoom:1,yaw:0}
}
type PathCheck =
  | { ok: true; maxZoomRatioPerViewport: number; maxYawDegPerViewport: number }
  | { ok: false; reason: 'too-short' | 'zoom' | 'yaw' | 'discontinuous' | 'not-identity-start' };

type CinemaFallback = 'low-fps' | 'load-failed' | 'error';   // load-failed: 舞台の <img> の error を検出したとき

interface HomeCinema {
  mount(root: HTMLElement, opts: { onFallback: (reason: CinemaFallback) => void }): boolean;
  // 作ったトリガー・rAF・Observer・リスナーをすべて片付け、層の transform と will-change を外し、
  // 出現演出の途中の要素を不透明度1に戻す。冪等。文書の高さと本文の位置は変えない（13.5）。
  // 静止へ移るとき・HOMEを離れるときの両方で使う。再開は mount をもう一度呼ぶ。
  // crossfade=true（HOMEに残ったまま静止へ移るとき）は、層の不透明度を0.15秒で0→変形を外す→0.15秒で1に戻す
  unmount(crossfade?: boolean): void;
}

// 内部の純関数（副作用を持たせない）
declare function poseAt(spec: ChapterSpec, p: number): CameraPose;   // 隣り合うキーの間を smoothstep で補間
declare function validatePath(spec: ChapterSpec, viewportsPerChapter: number): PathCheck;
```
- `validatePath`: `viewportsPerChapter`（章の行程÷画面の高さ）が0.8未満なら `too-short`。そうでなければ道筋を200点で標本化し、画面1つ分のスクロール（＝進み具合 `1 / viewportsPerChapter`）あたりのズームの比（大きい方÷小さい方）の最大が2以下か、向きの変化の最大が45度以下か、隣り合う標本の差が閾値以下（不連続がない）か、先頭が恒等姿勢か、を確かめる。`ok:false` の章は演出せず静止のまま残し、`[home-cinema]` の警告を出す（12.3・12.5）。
- 層の変形: `depth` が d の層は `translate3d(x·d %, y·d %, 0) scale(1 + (zoom − 1)·d) rotateY(yaw·d deg)`。`perspective` は層の親の `[data-cine-cam]` にある（CineChapters の「変形と奥行きの置き場所」）。`rotateZ` と `rotateX` は使わない（12.4）。
- Preconditions: `root` が接続済みで、`window.gsap` と `window.ScrollTrigger` がある。
- Postconditions: `mount` が true を返したとき、演出する章ごとにトリガーが1つあり、`FrameGuard` と `ResizeObserver` が動いている。false のときは何も作っていない。
- Invariants: 同時に mount されている root は1つだけ。`unmount` の後、HomeCinema が作ったトリガー・rAF・Observer・リスナーは残っていない。片付けるのは自分が作ったトリガーの一覧だけで、STORYの `_heroST` には触れない。

##### State Management
- **FrameGuard**（13.1）: HOMEが画面に出ていて、タブが表示されている間だけ、rAF の間隔を測る。毎秒20コマ未満が2秒以上続いたら `onFallback('low-fps')` を呼ぶ。タブが裏に回っている間（`document.hidden`）は測らない。mount 直後の1秒は、揺れとして数えない。
- `unmount()` は ScrollTrigger を kill してから層の transform を空にし、`will-change` を外す。本文は流れの中にあるため、位置は変わらない（13.5）。`mount()` の前には内部で `unmount()` 済みであることを確かめ、残っていれば先に片付ける。

**Implementation Notes**
- Integration: HomeMotionGate からだけ呼ぶ。
- Validation: `--fps`（1440×900）と `--widths 390 --height 844 --fps --cpu-throttle 4`（390）で、中央値と下位5%を Phase 0 の手計測と比べる。
- Risks: `scrub` の値を大きくすると停止までの時間が延びるため、0.5未満を守る。

### 演出要素の静止属性

#### StillAttribute（`particle-field`・`dream-city`）

| Field | Detail |
|-------|--------|
| Intent | `still` 属性が付いている間、位置・大きさ・回転・奥行きが変わる描画をしない |
| Requirements | 2.2, 6.1, 7.5, 12.1, 12.6 |

**Contracts**: State [x]

##### State Management
- 属性の付け外しを `observedAttributes = ['still']` と `attributeChangedCallback` で受ける。初期化の後でもすぐに切り替わる。接続の時点で付いていれば、最初から静止で描く。
- `particle-field`: 回転角を固定し、図形の自動切替（`hold`）、粒の揺れ（`sin` の項）、マウス反発を止める。描き方は次のとおり。
  - 「1回だけ描く」ときは、粒を現在位置から目標位置へ近づける補間（現行の `0.045 * k` の追従）を使わず、**粒を現在の図形の目標位置に直接置いてから**描く。補間の途中の姿で止まらないようにするため。
  - 描き直すのは次のときだけ: `still` が付いたとき、`document.fonts.ready` の後の `build()` で図形ができたとき（それより前は図形がないので描かない）、`ResizeObserver` による `resize()` のたび（canvas の寸法が変わると中身が消えるため）。それ以外は描画ループを休ませる。
  - `still` が外れたら、その時点から再開する（経過時間を飛ばさない）。
- `dream-city`: 時間の自動再生を止め、再生ボタンを隠す。スクロール連動のカメラを始点（移動0・拡大1）に固定し、地上／地下の表示（`.ddepth`）を隠す。要素が自前で入れるCSSの無限アニメ（`.dwarm-in` の `dcBreathe`、`.daurora-in` の `dcDrift`。後者は位置が動く）も、`dream-city[still] .dwarm-in, dream-city[still] .daurora-in { animation: none; }` で止める（今の `prefers-reduced-motion` 用の規則と同じ形）。時間帯ダイヤルの手動操作は残す（操作による切替はすぐに反映。本文の `pointer-events:none` で操作できる）。
- 属性がない場合の振る舞いは今と同じ（GOAL / VISION の `dream-city` は変わらない）。
- `customElements.get` のガード、画面外での停止、`disconnectedCallback` での片付けは今のまま。

**Implementation Notes**
- Integration: `visual-effects` の要件1（属性）と要件2（動きの抑制）に `still` を足す改訂が、同じ作業の中で要る。
- Validation: HOMEとGOAL / VISION を `--reduced-motion` のあり・なしで撮り、GOAL側の見た目と動きが変わらないことを確かめる。

### スタイル・検証・文書（概要のみ）

- **HomeCineStyles**（`css/site.css` 末尾）:
  - 重ね方: `--cine-stage-h`、舞台の `position:sticky; top:68px; height:var(--cine-stage-h); overflow:hidden; overflow:clip`（`hidden` を先に書く。横はみ出しを防ぐ。8.1）、本文の `margin-top:calc(-1 * var(--cine-stage-h))` と `min-height:var(--cine-len)`、層の `inset:0` と `transform-origin`（CineChapters の表）。
  - 文字の下地（6.5）は既存トークンのアルファ違いだけで作る（15.2）。明るい章は `rgba(255,253,245,.86)` 以上、暗い章は `rgba(7,11,22,.82)` 以上。下の絵が白でも黒でも本文と補助文が4.5:1以上になることを `research.md` に計算で残し、`--steps 12` の撮影で目で確かめる。
  - `:focus-visible` は、クリーム面で Action Blue、濃紺面で Gold の2pxリング（6.6）。クリーム面の小さい文字（13〜15px）の色に Action Blue は使わず、Action Blue Deep を使う。
  - `@media (prefers-reduced-motion: reduce)` の中で、HOME内の `animation` と、位置が変わる `transition` を止める（6.1）。
  - `@media (max-width: 760px)`: 舞台は `--cine-stage-h`（= `100svh − 68px`）のまま、sticky のまま。本文は1列にして文字の下地を全幅にし、`prologue` は `particle-field` を舞台の上側約40%の帯に、本文を舞台の上端から約45%の位置に置く（CineChapters の「最初の画面」の表と一致させる）。`city` は**HOME刷新ブロックの中で書き直す**（HOMEでは既存の `[data-patch="dream-city-wrap"]` を使わない。この data-patch は GOAL 用に残す）: `[data-screen-label="HOME"] [data-cine-chapter="city"] [data-cine-stage] { position:relative; top:auto; height:auto; aspect-ratio:3/2; }`、本文の `margin-top:0; min-height:0`。写真の収め方は、既存の `dream-city .dcam` / `.dcimg` のスマホ用の規則（全 `dream-city` に効く。高さ100%・contain）がそのまま3:2の窓に合うので、上書きしない。このとき舞台と章の高さが等しく行程は0なので、HomeCinema は `city` を除外する。
- **VisualCheckOptions**（`scripts/visual-check.mjs`）: 既定の幅は1440・390のまま（8.4）。追加するオプションは File Structure Plan のとおり。結果は今と同じく、問題の一覧と終了コードで返す。
- **AssetLedger**（`docs/asset-licenses.md`）: 列は「素材・用途・入手元・ライセンス名・無料であること・Web公開での利用可否・確認日・確認者・状態（採用／未確認で不採用）」。最初の行は GSAP 3.12.5（既存の再利用）で、ライセンス名と確認日は**要確認**（メインが一次情報で確かめて記入する）。新しい外部素材はない。未確認のもの（Fontshare など）は「未確認で不採用」として記録する（9.3・10.5）。
- **DesignDocUpdate**（`DESIGN.md`）で追記・修正する箇所:
  1. Overview: 方向性C（HOMEだけ映画的、他の画面は2026-09-19の静かなApple風のまま）であること、動画を使わずスクロール連動だけであること（11.1・11.2）
  2. Elevation & Depth の「やらないこと」: 「3Dチルト、強いパララックス」の禁止は**HOME以外**に限ると明記する。HOMEの上限（画面1つ分でズーム2倍・回り込み45度、傾きなし、停止後0.5秒以内に停止、章の中で明暗を変えない、スクロールと無関係な動きはHOMEでは止める）を書く
  3. 新しい節「HOMEの映画的な見せ方」: 章の構成と重ね方、静止表示へ切り替える条件、静止表示＝カメラの始点、演出の開始は読み込みの後
  4. Components: `cine-chapter`（舞台と本文）、`motion-toggle`（動きを止める。pill・1px hairline・13px・文字は Ink、hover と押された状態の文字は Action Blue Deep #2A6BA6、Action Blue #3B82C4 は枠とフォーカスリングだけ）
  5. Responsive Behavior: HOMEの章の390pxでの扱い
  6. 演出コンポーネント: `particle-field`・`dream-city` の `still` 属性。HOMEでは常に静止（既定案(a)）
  7. 「立体感(Depth)の方針」の L2 半透明: 今は「ヘッダー・メニュー等の上に重なる面だけ」に限っている。これを、**HOMEの章の本文の下地**（文字を舞台の絵の上で読めるようにする半透明のクリーム／濃紺。`backdrop-filter` は使わず、アルファだけ）まで広げると追記する。HOME以外には広げない
  - 仕上げで、`DESIGN.md` の記述と実装の食い違いを章ごとに点検する（11.3）

## Data Models
永続データは `sessionStorage['homeMotion:v1']` の1件だけ。

| キー | 型 | 意味 | 寿命 |
|---|---|---|---|
| `userStop` | boolean | 訪問者が「動きを止める」を押した | タブを閉じるまで（もう一度押して再開すると false） |
| `lowFps` | boolean | 描画が遅く、自動で静止にした | タブを閉じるまで |

- 読めない値や壊れた値は、両方 false として扱う（例外を出さない）。
- 「同じ訪問」は「同じタブを閉じるまで（再読み込みを含む）」と解釈した（オーナー確認事項4）。
- `state.homeMode` は `renderVals` を通じて `data-home-motion`・`aria-pressed`・ボタンの表示に反映する。この3つをDOMの直接操作で書き換えることはしない。

## Error Handling

### Error Strategy
どの失敗も「静止表示のまま何もしない」に落とす。既定が静止なので、失敗したときに元へ戻す作業は要らない。

| 失敗 | 検出 | 結果 |
|---|---|---|
| GSAP / ScrollTrigger が4秒以内にそろわない（CDNの不通、SRIの不一致） | HomeMotionGate の `_homeGsapWait` | 静止（`load-failed`） |
| `js/home-cinema.js` の読み込みに失敗 | `<script>` の `error` | 静止（`load-failed`） |
| 舞台の画像の読み込みに失敗 | 層の `<img>` の `error` | 静止（`load-failed`）。本文と `alt` は表示される |
| 描画に必要な機能がない | 判定時の機能確認 | 静止（`unsupported`）。例外を出さない |
| mount 中・スクロール中の例外 | HomeCinema の try/catch | `unmount()` の後、静止（`error`）、`[home-cinema]` の警告 |
| 章の行程が短い・道筋が上限を超える | `validatePath` | その章だけ演出しない、`[home-cinema]` の警告 |
| iframe を一時停止できない | `contentDocument` へのアクセス失敗 | 何もしない、`[home-cinema]` の警告 |

### Monitoring
サーバ側の監視はない。開発時は `visual-check` が `[home-cinema]` の警告とコンソールエラーを「問題」として数える。CIの警告（pa11y・Lighthouse・画像サイズ）は、緑でも報告する（既存のルール）。

## Testing Strategy
自動テストの仕組みはないため、`scripts/visual-check.mjs`（拡張後）と既存のCIで確かめる。

### Phase 0 刷新前の実測（数値の確定手順。tasks に進む前に行う）
1. 刷新に手を付ける前に、現在の `main` の状態で次を測り、`research.md` の「刷新前の実測」の表に記入する
   - CIの Lighthouse（`index.html`）: 文書だけを変える Pull Request でCIを3回実行し、成果物 `lighthouse-reports` から性能・アクセシビリティ・ベストプラクティス・SEO・LCP・CLS・TBT・HOMEの演出用ファイルの転送量を取って、3回の中央値を使う。あわせて、性能の減点の内訳（LCP の要素、TBT の主な原因のスクリプト）を書き出す（Windows でのローカル実行は完了しないため使わない）
   - `npm run check:a11y` での `index.html` の指摘件数（6.8 の比較元）
   - フレームレート（**Phase 0 ではコードを変えず、開発者ツールで手で測る**）: Chrome の開発者ツールの Performance パネルで記録し、HOMEの先頭から末尾まで一定の速さでスクロールして、Frames の区間からフレームレートの中央値と最も遅い区間を読む。1440×900 は絞りなし、390×844 は端末エミュレーションと CPU 4倍の絞りで測る。各2回ずつ測り、手順と値を `research.md` に残す。`visual-check.mjs` の `--fps` は、tasks の承認後のタスクで作る
   - HOME以外の全画面（PROFILE・ACHIEVEMENTS・WORKS系・STORY系・GOAL系・HOBBY系・CONTACT）を、既存の `npm run visual -- --page <画面> --out <前用フォルダ>` で撮影する（14.3 の比較元。既存の機能だけを使う）。`pages/` の各ページも `--file` で撮る。現行スクリプトの高さは900px固定なので、390px も高さ900で撮った画像を比較元とし、刷新後も同じ条件（`--height` を付けない）で撮って比べる
2. 提案値と現状を並べてオーナーに示し、確定してもらう。決め方の目安:
   - 現状が提案値より良い項目（例: CLS）: 提案値のまま確定するか、「現状を下回らない」を条件に足す
   - 現状が提案値より悪い項目（例: 性能0.5、TBT）: 原因がHOMEの中（演出の canvas・画像）にあるか、外（実行基盤の読み込みなど）にあるかを、Lighthouse の診断で切り分けて示す。HOMEの外が原因で、この仕様の範囲（要件14）では届かない場合は、要件7.1・7.2 の扱い（目標値を変える／範囲を広げる別仕様を作る／警告として受け入れる）をオーナーに決めてもらう
   - 12.2〜12.4 と 13.1 は実測で変わる性質のものではないため、提案値で確定するかだけを確かめる
3. 確定した値で、要件担当が `requirements.md` の「未決事項」8を更新する。ここまで終わってから tasks に進む（承認条件）

### 純関数の確認（ブラウザのコンソールか一時ページで）
- `poseAt`: p=0 で恒等姿勢、p を増やすと連続に変わる、p=1 で最後のキーと一致する（1.1・1.2・12.5）
- `validatePath`: 行程0.8画面未満、画面1つ分でズーム比2超、45度超、先頭が恒等でない、の各道筋を `ok:false` にする（12.3〜12.5）
- 判定: `reduced-motion`・`save-data`・保存済みの `userStop` / `lowFps` が、それぞれ単独で静止を選ぶ（6.1・6.3・13.1・13.2）

### 統合（visual-check とブラウザでの確認）
- HOME→PROFILE→HOME→戻るボタン、の順に移動し、`ScrollTrigger.getAll()` の数が増え続けないこと、他の画面の表示中にHOMEの舞台がDOMにないこと、待ち合わせのタイマーが残っていないことを確かめる（1.7・1.8・3.3）
- 演出中に「動きを止める」を押す。また開発者ツールで CPU を20倍に絞って `low-fps` を起こす。どちらでも、本文の画面上の位置（`getBoundingClientRect().top`）が切替の前後で変わらないことを確かめる（6.3・13.1・13.5）
- 止めた後にもう一度押して再開する、および「動きを減らす」設定をオン→オフにする。どちらでも演出が再び始まり、`ScrollTrigger.getAll()` のうち HomeCinema のトリガーが章の数を超えないこと（mount の重複がない）を確かめる。`low-fps` の後は、押しても再開しないことを確かめる
- `--reduced-motion` でHOMEを `--steps 12` で撮り、`[data-cine-layer]` に恒等でない transform がないこと、場面の内容が演出ありと同じことを確かめる（6.1・6.2）
- GSAP の `<script>` を遮断して開き、静止表示になり、コンソールエラーが出ないことを確かめる（1.6・8.2）
- 読み込みの直後（`load` の前）にHOMEの `[data-cine-layer]` に恒等でない transform がないこと、演出が `load` の後に始まることを確かめる（7.2・7.3）

### 表示（1440px・390px）
- 全画面で `npm run visual -- --page <画面>`: 横はみ出しとコンソールエラーがないこと（8.1・8.2）。HOMEは `--steps 12` で確かめる（全体撮影は sticky の舞台が伸びて意味がないため）
- HOME以外の全画面と `pages/` を Phase 0 の撮影と見比べ、差がないこと（14.1〜14.3）
- HOMEの `--steps 12`（**確認する画面の大きさは 1440×900 と 390×844**。390 は `--widths 390 --height 844`）: 各位置で見出し・本文・リンクが読めること、文字の下地があること（1.4・6.5）。最初の1枚に「動きを止める」が入っていること（6.4）。`city` の時間帯ダイヤルが、本文が重なっていてもクリックで操作できること
- Tab キーだけで、HOMEの全リンクと「動きを止める」を順に選べ、フォーカスのリングが見えること（6.4・6.6）
- `<head>` の1〜117行が `main` と同じであること（`git diff` の対象行が空）、`sitemap.xml`・`robots.txt`・`images/og-image.jpg`・アイコンに差分がないこと（4.1〜4.5）。`--hash profile`・`--hash story`・`--hash contact` で同じ画面が出ること（4.4）
- CONTACT画面で、フォームの検証・送信・結果表示が今までどおり動くこと（5.1）

### 性能
- CIの Lighthouse を3回実行し、中央値で 7.1・7.2 を判定する。基準に届かなければ、警告として報告する（既存のルール）
- HOMEの演出用ファイルの転送量の合計（新規は `js/home-cinema.js` だけ）と、新しい画像がないことを確かめる（7.4・7.6）
- `--fps` で、1440×900 は中央値60前後、390×844（`--height 844 --cpu-throttle 4`）は中央値30以上（7.5）。Phase 0 の手計測と同じ条件（端末エミュレーションと CPU 4倍）で比べる

## Security Considerations
- 新しい外部スクリプトはない。`js/home-cinema.js` は同一オリジンで、動的な `<script>` の `src` は固定の相対パスだけ（利用者の入力を使わない）。
- iframe への一時停止スタイルの追加は、同一オリジンの `pages/japan-glow.html` に対してだけ行い、外部の iframe には触れない。
- `sessionStorage` に保存するのは真偽値2つだけ（個人情報なし）。

## Performance & Scalability
- 目標: 要件7.1・7.2・7.5（提案値は Phase 0 の後に確定）。転送量は新規の `js/home-cinema.js` だけ（目安20KB未満）。
- 方針: 演出のスクリプトは、演出可のとき、ページの `load` の後のアイドル時間に読み込む。最初の見出しとナビの表示を待たせず、LCP・TBT の計測区間に重い処理を入れない（7.2・7.3）。動かすのは `transform` だけで、canvas は静止画を1回描くだけ。画素の上限は HomeCinema のとおり。`will-change` は画面に入っている章だけ。カスタム要素は今のとおり、画面外では描画を止める。
- **既知のリスク（承認条件）**: 現状の性能スコアは0.5（2026-12-02 の CI）。HOMEの見出しは React 実行基盤（unpkg から読み込む）の描画を待って表示されるため、LCP と TBT の大半はHOMEの外にある見込みが高く、この仕様の範囲（HOMEだけ）の変更では0.8に届かない可能性が高い。Phase 0 で切り分け、オーナーが要件7.1・7.2 の扱いを決めるまで tasks に進まない。

## Migration Strategy
```mermaid
graph LR
    P0[Phase0 実測と撮影 オーナー判断] --> P1[Phase1 still属性と静止表示のHOME]
    P1 --> P2[Phase2 HomeCinemaでカメラ演出]
    P2 --> P3[Phase3 検証とDESIGN md 台帳 visual-effects改訂]
```
- Phase 0 は tasks の前に行う（承認条件）。リポジトリのコードは一切変えず、既存のCI・既存のスクリプト・開発者ツールで測るだけ。`visual-check.mjs` のオプション追加は、tasks の承認後の最初のタスクにする。
- Phase 1 の時点で、HOMEは静止表示として完成している（HomeCinema を読み込まなくても、静止側の要件を満たす）。Phase 2 の後に問題が出たら、HomeMotionGate の読み込み（`startHomeCinema`）を止めるだけで Phase 1 の状態に戻せる。
- `DESIGN.md` と `visual-effects` の改訂は、実装と同じ Pull Request に入れる（11.1・11.3）。

## オーナー決定（2026-12-06）
- 確認事項1〜9は既定の提案どおりで承認。
- 確認事項3: スクロールと無関係に動く表示は、HOMEの演出中も止める（A）。
- 確認事項1: Phase 0 の実測で原因を切り分け、その結果をオーナーに見せて7.1・7.2の目標を決める。**決まるまで、性能目標に関わるタスクは確定させない**（tasks.md では「保留」と明記する）。

## オーナー確認事項（既定の提案つき）
| # | 論点 | 既定の提案 | 関わる要件 |
|---|---|---|---|
| 1 | Phase 0 の結果を受けた要件7.1・7.2 の扱い（**承認条件**） | 実測で原因を切り分けてから決める。HOMEの外が原因なら、目標値の見直しか別仕様の作成のどちらかを選ぶ | 7.1, 7.2 |
| 2 | 提案値（7.2・7.4・7.5・12.2〜12.4・13.1）の確定 | Phase 0 の実測と並べて確定する | 未決事項8 |
| 3 | スクロールと無関係に動く表示（点群の回転、夢の街の時間の自動再生、日本地図の波紋）をHOMEで演出中にも止めるか。12.6 の「先回りしない」の対象をカメラだけと解釈して動かす案もある | (a) 止める。カメラは `scrub` だけに一本化する（2.2 の条件に当たらなくなる） | 2.2, 12.6 |
| 4 | 「動きを止める」の扱い: 押し直すと再開する切替式にするか。理由が他にあって最初から静止のときは隠すか。「同じ訪問」はタブを閉じるまで（再読み込みを含む）でよいか | 切替式、隠す、タブを閉じるまで | 6.3, 6.4 |
| 5 | 日本地図の iframe を、`pages/` を変えずに親から一時停止する方式でよいか（`file://` では効かない場合がある） | 親から一時停止する | 14.2, 6.1 |
| 6 | 省電力の判定。標準の検出方法がないため、判定しないか、電池残量などを代わりに使うか | 判定しない。重い端末は描画速度の切替（13.1）で拾う | 13.3 |
| 7 | クリームと濃紺の入れ替わりは、章の境目を普通にスクロールで通り過ぎるときだけ起きる。これは 12.2 の「切り替わる表示」に当たらないと解釈してよいか | 当たらない | 12.2 |
| 8 | データ節約時に読み込まない「演出用のファイル」を、今回足すもの（`js/home-cinema.js`）に限ってよいか | 限る。既存の演出スクリプトと夢の街の画像は今どおり | 13.2 |
| 9 | 舞台を既存の素材だけで作ってよいか（新しい自作イラストを作る場合は、素材台帳への記載が要る） | 既存の素材だけ | 9.x, 7.4 |

- 要確認（オーナーではなくメインが一次情報で確かめる）: GSAP 3.12.5 のライセンス名と、無料で Web 公開に使えること（素材台帳の記入）。
