# プロジェクト構造

> 逆生成ドラフト（2026-12-02）。

## 構成の考え方
「1つのトップページ＋iframeで埋め込む個別ページ」。画面（home / profile / works / story / hobby / contact など）は `index.html` の中で切り替え、重い可視化だけを `pages/` に分けて iframe で読み込む。

## ディレクトリのパターン
### トップページ
**場所**: `/index.html`
**役割**: 全画面のマークアップ、ルーター（`#ページ名`）、お問い合わせ送信、演出の起動
**例**: `#profile` `#story` `#contact` でディープリンクできる

### 埋め込み用サブページ
**場所**: `/pages/`
**役割**: 地図・3Dなど単独で動く可視化。トップから iframe で読み込み、高さが要るものは `postMessage`（`hobbyFrameHeight`）で親に通知
**例**: `hobby-travel.html`（訪問地図）、`mobility-3d.html`（3D。`?clean` で装飾なし）

### 演出（Web Components）
**場所**: `/js/`（`support.js` は実行基盤、他は演出ごとに1ファイル）
**役割**: `<particle-field>` など自己完結のカスタム要素。属性で挙動を決め、`customElements.get` で二重登録を防ぐ

### スタイル・アセット
**場所**: `/css/site.css`、`/images/<カテゴリ>/`、`/fonts/`
**役割**: 共通CSSは1ファイルに集約。画像は用途別フォルダ（profile / story / works / travel など）

### 検証・運用
**場所**: `/scripts/`、`/.github/workflows/`
**役割**: 画像サイズ・アクセシビリティ・未使用アセット・撮影の各スクリプトと、CI／デプロイ

## 命名規則
- ファイル: kebab-case（`hobby-travel.html`、`journey-scene.js`）
- カスタム要素: ハイフン入りの小文字タグ名（`dream-city`）
- 画面ID: 小文字の英単語（`profile`、`castles`）

## 配信の原則
- 公開するのは `index.html` `css` `js` `images` `fonts` `pages` と検索エンジン向けファイルだけ（`deploy.yml` が明示的にコピー）。開発用ファイルは自然に配信対象外
- 画面を追加したら、ルーターの有効ページ一覧とナビ、`sitemap.xml`（個別ページの場合）を揃える

---
_パターンを書く。新しいファイルが既存パターンに従うなら、このファイルは更新不要_
