// 単体テスト: <flow-cycle>（visual-effects 仕様の循環図）
// 対象を tests/fixtures/flow-cycle.html に切り出し、他の画面・演出から独立して検証する。
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { setup } from "../helpers/browser.mjs";

describe("flow-cycle", () => {
  let env;
  let page;
  let errors;

  // ブラウザとテスト用ページを1回だけ用意する
  before(async () => {
    env = await setup();
    ({ page, errors } = await env.open("tests/fixtures/flow-cycle.html"));
  });

  // ブラウザとサーバを止める
  after(async () => {
    await env.close();
  });

  // 指定した要素内の SVG テキストをすべて取り出す
  const textsOf = (id) => page.$$eval(`#${id} svg text`, (els) => els.map((e) => e.textContent.trim()));

  it("items 未指定なら既定の5項目と中心テーマを描く", async () => {
    const texts = await textsOf("default");
    for (const label of ["地域創生", "教育", "EDUCATION", "まちづくり", "URBAN"]) {
      assert.ok(texts.includes(label), `「${label}」が描かれていない: ${texts.join(", ")}`);
    }
  });

  it("items 属性の項目をそのまま描く", async () => {
    const texts = await textsOf("custom");
    for (const label of ["A", "ALPHA", "B", "BETA", "C", "GAMMA"]) {
      assert.ok(texts.includes(label), `「${label}」が描かれていない: ${texts.join(", ")}`);
    }
    assert.ok(!texts.includes("教育"), "items 指定時に既定の項目が混ざっている");
  });

  it("SVG は1要素につき1つだけ作る（再接続で二重に描かない）", async () => {
    const count = await page.$eval("#default", (el) => {
      // 一度外して付け直し、connectedCallback が二重に描画しないことを確かめる
      const parent = el.parentNode;
      parent.removeChild(el);
      parent.appendChild(el);
      return el.querySelectorAll("svg").length;
    });
    assert.equal(count, 1);
  });

  it("ページエラーを出さない", () => {
    assert.deepEqual(errors, []);
  });
});
