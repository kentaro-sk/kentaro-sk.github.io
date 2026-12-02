# 設計書: visual-effects

> 逆生成ドラフト（2026-12-02）。

## 概要
4ファイルはいずれも即時実行関数で完結し、`HTMLElement` を継承したカスタム要素を `customElements.define` で登録する。依存ライブラリはなく、canvas/SVG/CSSで描画する。

### 目標
- 外部依存なしで軽く動く
- 属性だけで調整できる
### 非目標
- 要素同士の連携、画面側の状態管理

## 境界のコミットメント
### この仕様が持つもの
`js/particle-field.js` `js/journey-scene.js` `js/dream-city.js` `js/flow-cycle.js` と、dream-cityが読む画像（`images/effects/city/`）
### 境界の外
GSAP/ScrollTriggerを使うヒーロー演出（`index.html`）、配色・書体の方針（`DESIGN.md`）
### 許可する依存
ブラウザ標準（canvas、`IntersectionObserver`、`matchMedia`）のみ
### 再検証のきっかけ
- 属性名・既定値を変えたとき（`index.html` の利用箇所を確認）
- dream-cityの画像を差し替える・増減したとき（画像サイズ警告にも影響）
- 描画ループの方式を変えたとき（負荷・Lighthouseの性能スコアへの影響）

## ファイル構成
- `js/particle-field.js`: 点群。HOME各セクションの図形に対応。スクロール連動（`scroll-driven`）と `data-particle-alpha` を読む
- `js/journey-scene.js`: 夜景シーン
- `js/dream-city.js`: 6枚の画像を時間でクロスフェードし、カメラ移動・光のオーバーレイを重ねる。冒頭の `IMAGES` が差し替え点
- `js/flow-cycle.js`: 循環図

## 共通の作り
- ライフサイクル: `connectedCallback` で初期化（`_init` で二重初期化を防止）
- 可視判定: `IntersectionObserver`（`rootMargin` で少し手前から開始）で、画面外は更新しない
- 動きの抑制: `matchMedia('(prefers-reduced-motion: reduce)')` を初期化時に読む
- 登録: `if (!customElements.get(name)) customElements.define(name, Class)`

## 要件トレーサビリティ
| 要件 | 実現するもの |
|---|---|
| 1.1–1.4 | 各 `connectedCallback` の `getAttribute` と既定値 |
| 2.1 | 4要素の `reduce` / `reduced` / `animated` 判定 |
| 2.2 | `IntersectionObserver` による `vis` / `run` フラグ |
| 2.3 | `customElements.get` ガード |
| 3.1–3.3 | 各要素のスタイル初期化、`IMAGES`、図形補間 |

## テスト戦略
自動テストはない。
- `npm run visual -- --page HOME` などで撮影し、コンソールエラー・横はみ出しを確認
- 「動きを減らす」設定で静止することを手動確認
- Lighthouse（性能）の変動を `npm run check:lighthouse` で確認

## パフォーマンス
現状、Lighthouse性能スコアが基準0.8を下回る画面がある（index 0.5、mobility-3d 0.6。2026-12-02のCI実測、警告のみ）。演出の描画コストが要因かは未切り分け。

## 既知のギャップ
- `reduced-motion` 時の見え方（静止か非表示か）は要素ごとの実装を精読していない
- 性能スコア低下の原因は未特定
