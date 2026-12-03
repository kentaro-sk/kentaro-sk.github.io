# 技術スタック

> 逆生成ドラフト（2026-12-02）。

## アーキテクチャ
ビルド不要の静的サイト。フレームワークなしの素のHTML/CSS/JavaScript（Web Components）。`main` へのマージでGitHub Pagesに自動デプロイされる。サーバ側の処理はない。

## 中核技術
- **言語**: HTML / CSS / JavaScript（`const`/`let`、`var`は使わない）
- **画面構成**: `index.html` 1枚に全画面を持つSPA的構成（`<x-dc>` ランタイム。`js/support.js` が実行基盤で、手書きファイルとして直接編集してよい）
- **演出**: 手書きのカスタム要素（particle-field / journey-scene / dream-city / flow-cycle）、GSAP + ScrollTrigger（ヒーロー演出のみ）
- **地図・3D**: D3.js + topojson（日本地図・世界地図）、three.js（`pages/mobility-3d.html`）
- **外部サービス**: Google Fonts、Web3Forms（お問い合わせ送信）、CDN（jsDelivr・unpkg）
- **ランタイム（検証ツール用）**: Node.js 22.22以上

## 開発標準
- 外部ライブラリはCDNの既存バージョンを維持し、SRI（integrity）つきで読み込む。勝手に更新しない
- HTMLはインデント2スペース、属性はダブルクォート、文字コードutf-8
- 共通スタイルは `css/site.css` に集約。インラインstyleは許容し、同一値が3箇所以上で重複したときだけクラス化
- すべての関数・処理ブロックに日本語コメントを付ける
- 演出は `prefers-reduced-motion` を尊重し、画面外では描画を止める（IntersectionObserver）

## 検証の段階
同じ `npm run` スクリプトを段階ごとに実行する（定義は `package.json` に一元化）。
- 書き込み直前: 鍵・トークンの検出フックで書き込みを止める
- 編集直後・ターン終了時: `check:html` / `check:css`
- Pull Request: gitleaks・HTML構文・リンク切れ・CSS構文・単体/複合テスト（`npm test`）は**マージをブロック**。画像サイズ・アクセシビリティ（pa11y）・Lighthouseは**警告のみ**（ただし警告は必ず報告する）

## よく使うコマンド
```bash
npm run check:fast     # HTML + CSS（数秒）
npm test               # 単体テスト（tests/unit）＋複合テスト（tests/integration）
npm run check          # HTML/リンク/CSS/画像/アクセシビリティ
npm run visual -- --page PROFILE   # PC幅・スマホ幅で撮影し、コンソールエラー・横はみ出しを検査
```

## 主要な技術判断
- **フレームワークを入れない**: 軽さと長期保守のため。ビルドなしで配信物をそのまま置ける
- **警告のみのチェックがある理由**: 画質劣化・配色・スコアの変動は機械的に直せないため。常時赤になって形骸化するのを避ける
- **Web3Formsのアクセスキーは公開前提**: 運営者のメールアドレスはHTMLに現れない設計。未設定（`YOUR_`始まり）だと送信せず失敗表示にする

---
_標準とパターンを書く。依存関係の羅列にしない_
