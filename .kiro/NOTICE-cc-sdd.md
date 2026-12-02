# cc-sdd 取り込みの表記

このリポジトリの `.claude/skills/kiro-*/` と `.kiro/settings/` は、gotalab/cc-sdd v3.1.0（npm: cc-sdd@3.1.0、`--claude-skills --lang ja`）から取り込んだものです。
MITライセンスの許諾文は下に記載します。

## 運用ルール（このリポジトリ）
- `-y` / `--auto`（承認を飛ばす指定）と `/kiro-spec-batch`、`/kiro-impl` の自動ループ（タスク番号なしの実行）は使わない。
- `/kiro-impl` はタスク番号を指定した手動モードで使い、commitメッセージは日本語にする。pushとPRは `CLAUDE.md` の手順に従う。
- 取り込んだファイルを更新するときは `npx cc-sdd@latest` ではなく、版を固定して内容を確認してから反映する。
- プロジェクト直下の `CLAUDE.md` はインストーラで上書きしない（`ai-instructions/` から生成しているため）。

## このリポジトリでの変更点（取り込み元からの差分）
- 生成物（steering と specs）の置き場を、`.kiro/` の外の `docs/steering/` と `docs/specs/` に変更した。取り込んだスキル（`.claude/skills/kiro-*`）内の参照先を、`.kiro/steering` → `docs/steering`、`.kiro/specs` → `docs/specs` に置換している。テンプレートとルールは `.kiro/settings/` のまま。
- 取り込み元を更新するときは、この置換をやり直す。

## ライセンス全文

MIT License

Copyright (c) 2025 gotalab

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
