# 設計書: spa-navigation

> 逆生成ドラフト（2026-12-02）。現行実装の構造を記述したもので、新しい設計判断は含まない。

## 概要
`index.html` 内の `<x-dc>` コンポーネント（`class Component extends DCLogic`）が、状態 `page` を持つ単純なステートマシンとして画面を切り替える。URLハッシュと `history` を同期する。

### 目標
- ビルドなしで、ディープリンクと戻る／進むが動く
### 非目標
- サーバ側ルーティング、ページ単位のメタ情報の出し分け（SEOは `index.html` と `pages/` の各ファイルが担う）

## 境界のコミットメント
### この仕様が持つもの
画面状態（`state.page`）、`go()` / `pageFromHash()` / `popstate` 処理、ナビとモバイルメニューの開閉、iframe高さの受信処理
### 境界の外
各画面の中身、フォーム送信、演出の描画
### 許可する依存
`js/support.js`（`<x-dc>` 実行基盤）、ブラウザの `history` / `location`
### 再検証のきっかけ
- 画面（ID）を追加・削除したとき（有効ページ一覧・ナビ・`sitemap.xml` を揃える）
- `support.js` の実行基盤を更新したとき
- 埋め込みページの `postMessage` の形式を変えたとき

## ファイル構成
- 変更・追加の対象: `index.html`（ルーター、ナビ、各画面）
- 埋め込み側: `pages/hobby-travel.html`、`pages/hobby-castles.html`（高さ通知）

## システムフロー
1. ナビ押下 → `go(p)` → `setState({page:p, menu:false})` → `fx()`（演出の更新）→ 先頭へスクロール → `history.pushState({page:p}, '', '#'+p)`（同一画面なら積まない）
2. 初期表示 → `pageFromHash()` が有効ならその画面、無効なら現在画面。`replaceState` で履歴の起点を作る
3. 戻る／進む → `popstate` で `e.state.page`（なければハッシュ、なければhome）へ
4. iframe → 親へ `postMessage({type:'hobbyFrameHeight', h})` → 親が `data-autoframe` のiframeから送信元を照合して高さを設定

## 要件トレーサビリティ
| 要件 | 実現するもの |
|---|---|
| 1.1–1.4 | `go()`、`atXxx` 状態によるナビ強調、`samePage` 判定 |
| 2.1–2.4 | `pushState` / `replaceState` / `pageFromHash` / `popstate` |
| 3.1–3.2 | `state.menu` と `toggleMenu` |
| 4.1–4.2 | `onFrameMsg`（`iframe[data-autoframe]` と `contentWindow` の照合） |

## コンポーネントとインターフェース
- `go(p)`: ナビのクリックハンドラを返す。引数は有効ページ名
- `pageFromHash()`: `location.hash` を有効ページ一覧で検証して返す（無効は `null`）
- `onFrameMsg(ev)`: `ev.data.type === 'hobbyFrameHeight'` を処理

## エラー処理
無効なハッシュはhomeへフォールバック。`history` が使えない環境では例外を握りつぶして画面切替だけ動かす。

## テスト戦略
自動テストはない。確認は次の手動＋既存チェックで行う。
- `npm run visual -- --page PROFILE` などで各画面をPC幅・スマホ幅で撮影し、コンソールエラーと横はみ出しを確認
- ハッシュつきURLの直接表示、戻る／進む、メニュー開閉を手動で確認
- `npm run check`（HTML・リンク・CSS）

## 既知のギャップ
- 有効ページ一覧が `pageFromHash` と `renderVals` に重複して書かれている（コメントで「同一」と明記されているが、機械的な保証はない）
- 画面ごとの `<title>` は切り替わらない（未確認。切り替える処理は読み取れなかった）
