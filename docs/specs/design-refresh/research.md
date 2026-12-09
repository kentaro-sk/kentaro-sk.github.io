# 調査メモ: design-refresh

> 2026-12-03。ページ上の記載のみに基づく。記載がない・読めない項目は「未確認」とした。

> **オーナー指示（2026-12-03）: 課金のものは基本的に使わない。** MotionSites（有料）は参考情報として記録するだけで、購入・利用しない。

## MotionSites（motionsites.ai、Terms of Use 2026-11-22版）
- ライセンス: プロンプト本文・ソースコードを自分のプロジェクトにコピー、改変し、それで作ったサイトやアプリを公開・販売してよい。作ったサイトは作った本人のもの。
- 禁止: プロンプト本文・ソースコード自体の再販・再配布・共有、プロンプトライブラリの再公開、アカウント共有、スクレイピングや有料壁の回避。
- 料金（pricing）: 3か月 $129（1日3回のプロンプトコピー）、年 $279、永久 $399（定価 $759）。用途は「個人・クライアント案件」。
- 注意: 有料のため使わない（オーナー指示）。プロンプト本文は仕様・コミット・PRに載せない。
- MotionSites Studio（studio.motionsites.ai）: ブラウザ上のAIでデザインを自分用に作り替える。料金・規約の詳細は未確認（公式の別規約があるか未確認）。

## Fontshare（www.fontshare.com）
- 「Indian Type Foundry の無料フォント配信サービス」とトップのメタ情報にある。
- ライセンス本文は、ページがJavaScriptで描画され、規約データの取得元（api.fontshare.com）がこのセッションでは許可されていないため読めていない。**商用利用・Webフォント配信・日本語対応は未確認**。

## CTA Gallery / Footer Design / 60fps
- 未確認。参考にするのは考え方（CTAの見せ方・フッターの構成・マイクロインタラクション）だけとし、掲載デザインや素材は転用しない。

## AIデザインスキル10件
- 画像の一覧（スター数・一言説明）のみが根拠。各リポジトリのライセンスと内容は未確認。
- Hallmark / UI/UX Pro Max / Taste Skill / Jakub's Skills / Google Stitch Skills は、デザイン判断の観点を借りる候補。Scroll World はスクロール体験の候補（B案寄り）。Frontend Slides / Diagram Design / Archify は用途が異なり、今回は対象外。
- AI Website Cloner は他サイトの再現が目的のため、著作権の観点で使わない。

---

# 設計フェーズの調査（2026-12-03、設計担当）

> 未承認ドラフト。外部サイトの閲覧はしていない（WebSearch / WebFetch は使わない運用）。外部情報が要る点は「要調査」として残した。

## Summary
- **Feature**: `design-refresh`
- **Discovery Scope**: Extension（既存の `index.html` の `<x-dc>` コンポーネント・4つのカスタム要素・GSAP+ScrollTrigger への統合）。性能と動きの安全が要るため、light の手順に full の観点（リスク・性能）を足した。
- **参照したスキル**: kiro-spec-design（rules 一式）、uiux-standards（WCAG 2.2・Core Web Vitals の下限。§9 の jQuery 等の記述はこのリポジトリの現状と合わないため不採用）、portfolio-visual-check（撮影・検査の標準手順。使い捨てスクリプトを作らない方針に従い、確認手段は `scripts/visual-check.mjs` のオプション追加で用意する）
- **Key Findings**:
  1. GSAP+ScrollTrigger は**HOMEではなくSTORYのヒーロー**（`heroSync`、`[data-hero-wrap]`）だけで使われている。`tech.md` の「ヒーロー演出のみ」はSTORYのこと。HOMEで使うときは、STORYのトリガーと独立に作って片付ける必要がある。
  2. HOMEの現行の演出には「動きを減らす」設定を守っていない箇所がある: `homeReveal()`（全画面共通で translateY+blur を付ける）、ヒーローのCSS `riseIn`、`particle-field` の常時回転、`dream-city` のスクロール連動パン（reduce時はむしろ即時追従）、`pages/japan-glow.html` の無限 `ripple` アニメ（reduce未対応）。刷新ではHOMEに限ってこれらを静止させる必要がある。
  3. 画面は `js/support.js` が React 18.3.1（unpkg、SRIつき）で描画し、`<sc-if>` でHOMEの `<main>` ごと出し入れする。HOMEを離れるとカスタム要素は `disconnectedCallback` で止まり、戻ると新しい要素が作られる。HOMEの演出コントローラも同じ寿命に合わせればよい。

## Research Log

### 既存の演出と寿命
- **Context**: 要件1.7・1.8・3.3（HOME外で止める・戻ったとき二重に動かない・他画面へ持ち込まない）
- **Sources Consulted**: `index.html` 1489–2039行（`Component`）、`js/support.js` 645–688行（`walkIf`）、`js/*.js`
- **Findings**:
  - `fx()` は `componentDidUpdate` のたびに呼ばれる（フォーム入力でも呼ばれる）。ページが変わったときだけ `this._pg` で初期化をやり直す。
  - `heroSync()` は `this._heroST` を `trigger.isConnected` で検査し、DOMが作り直されたら kill して作り直す。同じ型をHOMEにも使える。
  - `onStoryResize` は幅が変わったときだけ `ScrollTrigger.refresh()` を呼ぶ。HOMEのトリガーにも効くので、HOME側で別のリサイズ処理は要らない。
  - `particle-field` / `journey-scene` / `dream-city` は `disconnectedCallback` で rAF と Observer を止める。`particle-field` は HOME 専用、`journey-scene` は HOME 専用で `animate` 属性なし（＝もともと静止画）、`dream-city` は HOME と GOAL / VISION の2か所。
- **Implications**: 演出コントローラは「HOMEの `<main>` 要素に結び付く」寿命にし、`isConnected` で作り直しを検出する。カスタム要素の振る舞いを変えるときは、属性を足す形にしてGOALの `dream-city` を変えない。

### 「動きを減らす」と自動で動く表示
- **Context**: 要件2.2・6.1〜6.4・12.6
- **Findings**:
  - `particle-field`: reduce時も `angle` の回転・粒の揺れ・マウス反発が続く。`hold`(4200ms)ごとの図形切替はreduce時のみ止まる。
  - `dream-city`: 時間のクロスフェード（自動）には再生/停止ボタン（キーボード可）がある。スクロール連動のカメラ（translateY と scale 1.06）は reduce 時も動き、追従が即時になる。
  - `pages/japan-glow.html`: `ripple`（scale .35→2.6、4.4秒、無限）と `breathe`。reduce未対応。`pages/` は要件14.2で変えられない。同一オリジンの iframe なので、親から `contentDocument` に一時停止のスタイルを足すことはできる（GitHub Pages上では同一オリジン。`file://` 直開きではブラウザにより不可）。
- **Implications**: `particle-field` と `dream-city` の2要素に共通の「静止」属性 `still` を足す（`journey-scene` はHOMEで `animate` なし＝もともと静止画なので変更不要）。既定案(a)では、HOMEでは演出中も `still` を付けたままにし、カメラはHomeCinemaの `scrub` だけに一本化する。iframe は親から一時停止する（不可のときの扱いはオーナー確認）。

### 性能の現状
- **Context**: 要件7.1・7.2
- **Findings**: `visual-effects/design.md` によると 2026-12-02 の CI 実測で `index.html` の性能スコアは 0.5（基準0.8未満、原因は未切り分け）。`lighthouserc.json` は4カテゴリの `minScore 0.8` だけを warn で見ており、LCP/CLS/TBT の閾値はない。レポートは CI の成果物 `lighthouse-reports`（`.lighthouseci`）に残る。HOMEの見出しは React の描画を待つため、LCP は演出より実行基盤の読み込みに左右される可能性が高い。
- **Implications**: 刷新前に実測して原因を切り分ける手順を設計に入れる（Phase 0）。HOMEの中の変更だけで0.8に届かない場合は要件の見直しが要る（オーナー確認）。

### 外部素材
- **Findings**: 刷新で新しく外部から取り込むものはない設計にした（書体・画像・ライブラリの追加なし）。再利用する GSAP 3.12.5 は既存。GSAP の配布条件（無料で商用・Web公開に使えるか）は、このセッションでは一次情報を読めていない。
- **Implications**: 素材台帳（要件9.2）に GSAP を「既存・再利用」として載せ、ライセンス名と確認日はメインが一次情報で確認して埋める（**要調査**）。

### 省電力・データ節約の検出
- **Findings（ブラウザ仕様の一般知識。一次情報は未確認）**: データ節約は Chromium 系の `navigator.connection.saveData` が知られている。`prefers-reduced-data` は実験的で、ほぼ未実装と理解している。「省電力モード」を直接知らせる標準APIは知る限りない（Battery Status API は充電状態と残量だけで、Chromium系のみ）。
- **Implications**: 要件13.3は「ブラウザが知らせている場合」に限る条件なので、既定案では省電力を判定しない（理由 `power-saving` を型に入れない）。重い状態は13.1（描画が遅いときの切替）で拾う。電池残量を代わりに使うかはオーナー確認（**要調査**）。

## Architecture Pattern Evaluation

| Option | Description | Strengths | Risks / Limitations | Notes |
|---|---|---|---|---|
| A. GSAPの `pin` で場面を固定 | STORYの `heroSync` と同じ型 | 既存の書き方 | `pinSpacing` で文書の高さが変わる。途中で静止表示に切り替えると読んでいる位置が飛ぶ（13.5に反する） | 不採用 |
| B. 章ごとの `position:sticky` 舞台＋本文を負のマージン（`margin-top: calc(-1 * (100svh - 68px))`）で重ねる（スクロールテリング） | 舞台（背景の絵）だけをカメラで動かし、文字は普通にスクロールする。章の行程が0.8画面未満の章は演出しない | 文字が常に読める（1.4）。演出の有無で配置が同じなので、静止への切替で位置が飛ばない（13.5）。失敗時は何もしなければ静止表示（1.6） | 章の長さぶんスクロールが長くなる | **採用**。`dream-city` の sticky 窓と同じ考え方 |
| C. 新しいカスタム要素 `<home-cinema>` に包む | Web Components の型に合わせる | 自己完結 | React（DCランタイム）が子要素を描画するため、子を包む要素は扱いが難しい。HOMEの複数の章とGSAPをまたぐ調停は「自己完結の演出」の範囲を超える | 不採用。コントローラは `window.HomeCinema` の小さなオブジェクトにする |

## Design Decisions

### Decision: 既定は静止、条件がそろったときだけ演出を足す（フェイルセーフ）
- **Context**: 1.6・6.1・13.2〜13.4。判定より前に一瞬でも動くと「動きを減らす」設定に反する。
- **Alternatives Considered**: 1) 既定で動かし、条件に当たったら止める 2) 既定で静止し、条件がそろったら動かす
- **Selected Approach**: 2。HOMEのマークアップは静止表示として完成させ、`still` 属性も最初から付けておく。判定で演出可となったときだけ `js/home-cinema.js` を読み込み、`still` を外す。
- **Rationale**: スクリプトやGSAPの読み込み失敗・未対応ブラウザ・データ節約時に「何もしない」だけで要件を満たせる。
- **Trade-offs**: 演出が始まるまでの一瞬、静止表示が見える。最初の場面は静止の姿勢＝カメラの始点にそろえて、継ぎ目が見えないようにする。

### Decision: 2つのカスタム要素（`particle-field`・`dream-city`）に共通の `still` 属性（一般化）
- **Context**: 2.2・6.1・6.3・13.x。止め方が要素ごとに違うと、HOMEの判定から個別に操作することになる。
- **Selected Approach**: `particle-field` と `dream-city` に `still` 属性（属性の付け外しを監視）を足す。付いている間は位置・大きさ・回転・奥行きが変わる描画をしない。属性がない場合は今と同じ（GOALの `dream-city` は変わらない）。`journey-scene` はHOMEで `animate` を付けていないので変更不要。`still` は `renderVals` の `homeStillAttr`（`''` / `null`）に結び付ける。`null` で属性が外れない場合は、`homeMotionSync()` で `toggleAttribute` を毎回かけ直す。
- **既定案(a)（2026-12-03 レビュー後）**: HOMEでは演出中も `still` を付けたままにする。スクロールと無関係に動く表示（点群の回転・夢の街の時間の自動再生・日本地図の波紋）はHOMEでは常に止め、カメラは HomeCinema の `scrub` だけに一本化する。案(b)（12.6 の対象をカメラに限ると解釈して演出中は動かす）はオーナー確認事項。

### Decision: 演出の開始は load の後のアイドル時間
- **Context**: 7.2・7.3（LCP・TBT の計測区間に重い処理を入れない）
- **Selected Approach**: `load` の後、`requestIdleCallback`（`timeout: 1500`）か `setTimeout(300)` を待ってから GSAP を確認し、`js/home-cinema.js` を読み込む。それまでは静止表示（`still` のまま）。GSAP待ちのタイマーは STORY の `_gsapWait` と別名の `_homeGsapWait` にし、`componentWillUnmount` で解除する。

### Decision: 短い章を演出しない
- **Context**: 本文が短い章で行程が0に近いと、ScrollTrigger の開始と終了が一致して進み具合が0→1に飛び、`validatePath` の「画面1つ分あたり」も誤判定になる。
- **Selected Approach**: 章ごとに最小の長さ（`--cine-len`）をCSSで与え、実測した行程が0.8画面未満の章は演出しない。HOMEの `<main>` の `ResizeObserver`（200msの間引き）で `ScrollTrigger.refresh()` と再検査を行う。
- **Follow-up**: `visual-effects` の要件1（属性）と要件2（動きの抑制）に `still` を足す改訂を、同じ作業の中で要件担当が行う。

### Decision: 新しい画像・書体・ライブラリを足さない（Build vs Adopt）
- **Context**: 7.4・7.7・9.x・10.x・15.x
- **Selected Approach**: 舞台は既存の写真・イラスト・canvas演出・CSSのグラデーションだけで作る。カメラは既存の GSAP+ScrollTrigger の `scrub` で、新しいライブラリは使わない（three.js 等は `pages/mobility-3d.html` 用で、HOMEには持ち込まない）。
- **Rationale**: 転送量1.5MB以内が自明に守れ、ライセンス確認も GSAP（既存）だけで済む。
- **Trade-offs**: 絵の種類は既存素材の範囲に限られる。新しい自作イラストが欲しい場合は、別途オーナーの判断と素材台帳への記載が要る。

### Decision: カメラの上限は実行時に検査し、超えたら章ごと静止（単純化）
- **Context**: 12.3〜12.5
- **Selected Approach**: カメラの道筋（キーフレーム）は定数で持ち、章の実際の長さ（px）を測ってから「画面1つ分あたりのズーム倍率・向きの変化」を計算する。上限を超える章は演出せず静止にし、`[home-cinema]` で始まる警告を出す（コンソールの「エラー」は出さない。8.2）。ロール（画面の傾き）は道筋の型に持たせない。

### Decision: 明暗の切替は章の境目の通常スクロールだけにする
- **Context**: 12.2（画面の25%以上が白⇔黒へ0.5秒以内に変わらない）と 6.2（静止時の場面切替は即時か0.3秒以内）の両立
- **Selected Approach**: 1つの章の中では明るさの系統（クリーム系か濃紺系か）を変えない。クリーム⇔濃紺は、今のHOMEと同じく章の境目が普通にスクロールして入れ替わるだけにする。静止時の0.3秒以内の切替は、同じ明るさ系統の中だけで起きる。
- **Follow-up**: 「訪問者のスクロールで境目が通り過ぎること」は12.2の「切り替わる表示」に当たらない、という解釈をオーナーに確認する。

### 合成（design-synthesis）の結果
- **一般化**: 「動きを減らす設定」「止めるボタン」「データ節約」「未対応」「読み込み失敗」「描画が遅い」「例外」は、どれも「HOMEを静止表示にする理由」の違いにすぎない。理由の集合を持つ1つの判定（`HomeMotionGate`）にまとめ、静止の適用方法は1つにした。
- **Build vs Adopt**: カメラはGSAP（既存）を採用、カスタム要素は既存を属性追加で再利用、新規はHOMEの調停役 `js/home-cinema.js` だけ。
- **単純化**: 章ごとの個別コンポーネントやプラグイン機構は作らない。章の違いはデータ（キーフレームの表）だけで表す。演出のない章（活動カード・CONTACT）は舞台を持たない。

## Risks & Mitigations
- 性能スコア0.8に届かない（現状0.5）— Phase 0で原因を切り分け、HOMEの中で直せないものはオーナーに要件の扱いを相談する
- canvas を CSS で拡大するとぼやける（解像度は transform をかける前の寸法で決まる） — 事前に大きく配置しておく方式は「静止＝変形なし」と矛盾するので取らない。canvas の層の depth を小さくして、実際の拡大を1.36倍までに抑える
- iframe（日本地図）の一時停止が `file://` で効かない — GitHub Pages では同一オリジンで効く。効かないときの扱いはオーナー確認
- スマホのアドレスバー開閉で舞台の高さが変わりカクつく — 舞台の高さは `100svh`（未対応は `100vh`）、`ScrollTrigger.config({ ignoreMobileResize: true })`（STORYと同じ値）
- `fx()` が入力のたびに呼ばれ、HOMEの初期化が何度も走る — HOMEの `<main>` 要素の同一性と `isConnected` で一度だけにする

## 刷新前の実測（Phase 0 で記入する）
| 項目 | 1440px | 390px | 取り方 |
|---|---|---|---|
| Lighthouse 性能 / アクセシビリティ / ベストプラクティス / SEO（index.html） | （CIはモバイル設定のみ） | 性能 **0.49**（0.53・0.49・0.37）/ 0.99 / 1.00 / 1.00 | CI成果物 `lighthouse-reports`、2026-12-03〜06の文書だけのコミット3回（実行 47130989141・47129928539・47128752616）の中央値。目標0.8に対し性能が未達（警告）。ほかの3項目は目標を満たす |
| LCP / CLS / TBT（index.html） | （同上） | LCP **約53.2秒**（52.7・53.2・53.2）/ CLS **0** / TBT **515ms**（355・515・1222） | 同上（Lighthouse の模擬スロットリング値）。提案値（LCP 2.5秒・CLS 0.1・TBT 200ms）に対し、LCPとTBTが大幅に未達。CLSは達成 |
| HOMEの演出用ファイルの転送量（JS・画像） | （同上） | ページ全体 約19.3MB（画像 約17.85MB、JS 約0.23MB、フォント 約0.87MB、CDN 約0.22MB、リクエスト123件）。HOMEの演出用に限った転送量は未分離（演出の canvas は自前JSのみで、画像は dream-city の6枚） | 同上の `network-requests`（実行 47130989141）。1.5MB以下の目標（7.4）は「HOMEに**加える**ファイル」の話で、現状の全体量とは別 |
| pa11y の指摘件数（index.html） | 0件（CI、WCAG2AA、2026-12-03〜06の3回とも同じ） | — | CIログ。**注意**: `pages/mobility-3d.html` は pa11y が「Navigation timeout of 60000 ms」で実行に失敗（3回とも）。件数0は index.html のみ。ローカルの `npm run check:a11y` による再取得は未実施 |
| HOMEをスクロール中のフレームレート（中央値・下位5%） | **中央値 15fps**、下位5% 約5〜7.5fps、最悪フレーム 150〜200ms（2回とも同じ傾向。何も操作せずHOMEの先頭で止まっていても中央値15fps） | **中央値 15fps**、下位5% 7.5fps、最悪フレーム 約200ms（2回とも） | 2026-12-06、オーナーのPC（Windows、20コア、画面の拡大率1.875）の Claude デスクトップアプリ内蔵ブラウザ（Chrome 156系）。公開中の本番サイト（刷新前）を開き、`requestAnimationFrame` でフレーム間隔を記録しながら、HOMEの先頭から末尾まで毎秒1000pxで一定速度スクロール（約5〜7秒）。幅は 1440×900 と 390×844 に切り替え。対照として軽いページ（robots.txt）は同じ環境で 60fps。**注意**: 開発者ツールの Performance パネルではなく、CPU4倍の絞りもかけていない（390幅も絞りなし）。この環境の実測なので、本来の指標としては下位の目安。それでも現行HOMEは60fps（PC）・30fps（スマホ）の提案値（7.5）を大きく下回る |
| 性能の減点の内訳（LCPの要素、TBTの主な原因） | — | **LCPの要素は PROFILE 画面のプロフィール写真**（`images/profile/photo-kentaro.jpg`）で、HOMEの外。画像だけで約17.85MBが index.html の読み込み時に転送され、上位は STORY・WORKS・PROFILE の画像（各1.4〜2.3MB）。TBT の主因は GSAP ScrollTrigger の評価（約1.15秒）、React と ReactDOM（合わせて約1.15秒）、index.html のテンプレート組み立て（約0.5秒）。演出用の自前JS 5本（support.js、particle-field.js、dream-city.js、journey-scene.js、flow-cycle.js）は描画をブロックする読み込み（各0.3〜0.75秒） | Lighthouse の診断（実行 47130989141）。**切り分け**: LCP・転送量・TBTの大半は、HOMEの外（全画面の画像と実行基盤の読み込み）が原因。要件14（HOME以外を変えない）の範囲では、7.1（性能0.8）・7.2（LCP 2.5秒）に届かない見込みが高い |
| 刷新前のスクリーンショット（HOME・HOME以外のナビ6画面・`pages/` の4ページ） | 保存先: `/mnt/project-files/design-refresh/before/`（プロジェクトの共有フォルダ。リポジトリには入れない）。HOME・PROFILE・WORKS・STORY・GOAL・HOBBY・CONTACT と `hobby-castles`・`hobby-travel`・`japan-glow` を 1440 と 390 で撮影（20枚）。**`mobility-3d` は撮れていない** | 撮影日 2026-12-06。基準コミット: `43e79ef76e7dd3c8640e7c0f6290ac3cd755e6a1`（`main` の先頭。サイトのファイル `index.html` `css/` `js/` `pages/` `images/` は、それより前の `b9f7e71` と同一で、間の差分はエージェント定義のみ） | 既存の `npm run visual -- --page <各画面> --out <前用フォルダ>`（高さは既定の900px。刷新後も同じ条件、`--height` なし）。サブ画面（achievements・vision など）はタスク2.4で `--hash` を作って撮る。**刷新前からある問題（このクラウド環境での撮影）**: ①`mobility-3d` は読み込み完了に至らず30秒で打ち切られる（CIの pa11y も同じページで60秒の打ち切り。サイト側の既存の問題の可能性が高い）。②`hobby-travel` は国旗画像の配信元 `flagcdn.com` にこの環境から接続できず、コンソールエラーが出る（環境の制限で、サイトの不具合ではない）。③HOME・PROFILE等は問題なし |

## References
- `docs/specs/visual-effects/design.md`・`requirements.md`、`docs/specs/spa-navigation/design.md`
- `DESIGN.md`（Elevation & Depth の「やらないこと」、Responsive の dream-city）
- `lighthouserc.json`、`.github/workflows/ci.yml`（成果物 `lighthouse-reports`）
- WCAG 2.1 の 2.3.1（3回の閃光）・2.2.2（一時停止・停止・非表示）・1.4.3（コントラスト）・2.3.3（操作によるアニメーション）— 要件の根拠として要件担当が参照したもの。本設計では一次情報を再確認していない

## Phase 0 の結果とオーナー判断の材料（タスク1.5、2026-12-06）

### 実測と提案値の比較
| 項目 | 提案値（要件） | 刷新前の実測 | 判定 | 原因の位置 |
|---|---|---|---|---|
| Lighthouse 性能（7.1） | 0.8以上 | 0.49（モバイル設定、CI3回の中央値） | 未達 | HOMEの外が主因 |
| LCP（7.2） | 2.5秒以内 | 約53秒（要素はPROFILEのプロフィール写真） | 大幅未達 | HOMEの外 |
| TBT（7.2） | 200ms以内 | 515ms（355〜1222） | 未達 | 大半はHOMEの外（GSAP・React・テンプレート組み立て）。演出用の自前JS5本も描画ブロック |
| CLS（7.2） | 0.1以下 | 0 | 達成 | — |
| ページ全体の転送量 | （7.4は「HOMEに加える分」が1.5MB以下） | 約19.3MB（画像17.85MB） | 参考 | HOMEの外（全画面の画像を最初に読む） |
| フレームレート（7.5） | PC 60 / スマホ 30 | 15fps（PC・スマホとも中央値） | 大幅未達 | HOMEの内外とも。HOME先頭で止まっていても15fps |
| pa11y（6.8） | 刷新前より増やさない | index.html は0件 | 比較元あり | `mobility-3d` は実行失敗 |
| アクセシビリティ・ベストプラクティス・SEO | 0.8以上 | 0.99 / 1.00 / 1.00 | 達成 | — |

### 分かったこと
1. **LCP・転送量・性能スコアは、HOMEの中を直しても届かない。** index.html は全画面の画像（約17.85MB）を最初に読んでおり、これは要件14（HOME以外を変えない）の範囲外。
2. **現行のHOMEはPCでも約15fps。** 提案値の60fps（PC）・30fps（スマホ）は、いまの時点で守れていない。この環境の実測は画面の拡大率1.875のPCで、拡大率が高いほど悪くなる。HOMEの演出（点群の canvas など）自体が重い可能性があり、「強め」のカメラ演出を足す前に、現行の描画負荷を切り分ける必要がある（タスク2〜3の中で `--fps` で測る）。
3. 設計は「演出の追加でこれ以上悪くしない」ことを守る構造（既定は静止、演出は `load` の後、遅いと自動で静止）にしてある。

### オーナーが選ぶ項目
1. **要件7.1・7.2（Lighthouse 性能・LCP/TBT）の扱い**
   - A: 目標を「刷新前（0.49・LCP約53秒・TBT515ms）を下回らない」に読み替える。今回の仕様の範囲（HOMEのみ）で完結する。タスク10は「悪化していないことの確認」になる。
   - B: 範囲を広げる別の仕様を作る（全画面の画像を遅延読み込みにする、実行基盤の読み込み方を改める）。HOME以外の見た目は変えず、読み込みだけを変える。今回の仕様とは別に、要件・設計・タスクから行う。
   - C: 警告として受け入れる（目標は書いたまま、未達を既知の警告として残す）。
   - 推奨: A（今回の刷新の邪魔をせず、悪化だけ防ぐ）。B は刷新の後に別の仕様として検討する。
2. **要件7.5（フレームレート）**: 現行が15fpsのため、60/30fpsを「刷新後の目標」にするか、「現行（15fps）を下回らない」にするか。推奨: 現行を下回らないことを必須にし、60/30fpsは目標として記録（未達は警告）。
3. **提案値の確定**: 12.2〜12.4・13.1（点滅・ズーム・回転・低fpsでの静止切替）は実測で変わる性質ではないため、提案値のまま確定してよいか。推奨: 確定。ただし13.1の「20fps未満が2秒続いたら静止」は、現行が15fpsなので、**現行のままだと演出が始まる前に静止に切り替わる**。13.1の基準値は、描画負荷の切り分けの後に決めたい。

## GSAP のライセンス確認（2026-12-09、メインが公式ページで確認）
- 出典: https://gsap.com/standard-license/ （「Standard "No Charge" GSAP License」）。
- 要点: 商用・非商用を問わず、サイトやアプリに**無料で**使える。条件は「利用者（訪問者）から利用料や閲覧料を一切取らないこと」。制作の一回きりの報酬を依頼主から受けるのは問題ない。対象は GSAP 本体と関連プラグイン（ScrollTrigger を含む）。禁止されるのは、Webflow と競合する「コード不要のアニメーション作成ツール」への組み込みなど。著作権表示の削除は不可。
- このサイトの判定: 訪問者から料金を取らない個人サイトなので条件を満たす。**無料で採用できる**（要件9.3・10を満たす）。既存どおり、CDN（jsDelivr）から版 3.12.5 のまま読み込み、勝手に更新しない。
- 注意: ライセンス文面は改定されうる（運営元は Webflow）。採用版 3.12.5 に付属の LICENSE の確認と、素材台帳（`docs/asset-licenses.md`）への記載は実装時のタスクで行う。
