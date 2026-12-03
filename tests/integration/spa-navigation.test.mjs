// 複合テスト: 画面切替とURLハッシュ・履歴の同期（spa-navigation 仕様の要件1・2）
// index.html 全体を開き、ナビ・ルーター・履歴が組み合わさって正しく動くかを確かめる。
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { setup, wait } from "../helpers/browser.mjs";

describe("spa-navigation", () => {
  let env;

  // ブラウザとサーバを用意する
  before(async () => {
    env = await setup();
  });

  // ブラウザとサーバを止める
  after(async () => {
    await env.close();
  });

  // 現在のURLハッシュを返す
  const hashOf = (page) => page.evaluate(() => location.hash);

  // ナビのリンクを文字で探してクリックする（visual-check.mjs と同じ探し方）
  const clickNav = (page, name) =>
    page.evaluate((label) => {
      const matches = [...document.querySelectorAll("a")].filter((a) => a.textContent.trim().toUpperCase().startsWith(label));
      const target = matches.find((a) => a.classList.contains("c-016") || a.classList.contains("c-014")) || matches[0];
      if (!target) return false;
      target.click();
      return true;
    }, name);

  it("要件2.2: 有効なハッシュつきURLで開くと、その画面のまま始まる", async () => {
    const { page } = await env.open("index.html#profile");
    await wait(300);
    assert.equal(await hashOf(page), "#profile");
    await page.close();
  });

  it("要件2.3: 無効なハッシュなら home になる", async () => {
    const { page } = await env.open("index.html#no-such-page");
    await wait(300);
    assert.equal(await hashOf(page), "#home");
    await page.close();
  });

  it("要件2.1・2.4: ナビで移るとハッシュが変わり、戻るで前の画面へ戻る", async () => {
    const { page } = await env.open("index.html");
    await wait(300);
    assert.ok(await clickNav(page, "PROFILE"), "PROFILE のナビが見つからない");
    await wait(300);
    assert.equal(await hashOf(page), "#profile");
    await page.goBack();
    await wait(300);
    assert.equal(await hashOf(page), "#home");
    await page.close();
  });

  it("要件1.4: 表示中の画面の項目を再度押しても履歴を増やさない", async () => {
    const { page } = await env.open("index.html");
    await wait(300);
    await clickNav(page, "PROFILE");
    await wait(300);
    const before = await page.evaluate(() => history.length);
    await clickNav(page, "PROFILE");
    await wait(300);
    assert.equal(await page.evaluate(() => history.length), before);
    await page.close();
  });
});
