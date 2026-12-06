// テスト共通の準備処理（単体テスト・複合テストの両方で使う）。
//
// 目的: 「プロジェクト直下を配信するローカルサーバを立てる → ヘッドレスブラウザを起動する →
// 外部への通信を止めたページを開く」を各テストで書かずに済むようにする。
//
// 安全のための決めごと:
//   - 127.0.0.1 以外への通信は、ライブラリ配信元（CDN・Google Fonts）からの GET による読み込みだけを
//     通し、それ以外はすべて中断する（お問い合わせの外部送信などをテストから実際に送らないため）。
//     画面の実行基盤（React）が CDN から読み込まれるため、CDN を止めると画面が起動しない。
//     外部サービスの応答が要るテストは mocks で偽の応答を返す。
//   - サーバはプロジェクト外のファイルを配信しない（パストラバーサル対策）。
//
// 前提: puppeteer が node_modules にあること（pa11y の依存として `npm install` で入る）。

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize, resolve } from "node:path";
import puppeteer from "puppeteer";

// 拡張子ごとの Content-Type
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
};

// 読み込みを許可するライブラリ配信元（GET のみ）。index.html が読み込む CDN に合わせる
const LIBRARY_HOSTS = ["cdn.jsdelivr.net", "unpkg.com", "fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com"];

// ライブラリ配信元からの GET かどうかを判定する
const isLibraryRequest = (url, method) => {
  try {
    return method === "GET" && LIBRARY_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
};

// プロジェクト直下を配信する静的サーバを空きポートで起動し、URLと停止関数を返す
export async function startServer(root = process.cwd()) {
  const ROOT = resolve(root);
  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
      const target = normalize(join(ROOT, urlPath === "/" ? "index.html" : urlPath));
      // プロジェクト外のファイルは配信しない
      if (!target.startsWith(ROOT)) {
        res.writeHead(403).end();
        return;
      }
      const body = await readFile(target);
      res.writeHead(200, { "content-type": MIME[extname(target).toLowerCase()] || "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return { baseUrl, close: () => new Promise((ok) => server.close(ok)) };
}

// サーバとブラウザをまとめて起動する。テストの before() で呼び、after() で close() する
export async function setup() {
  const srv = await startServer();
  const browser = await puppeteer.launch({ headless: true, args: process.env.CI ? ["--no-sandbox"] : [] });
  return {
    baseUrl: srv.baseUrl,
    browser,
    // ページを開く。外部通信を止め、コンソールエラーとページエラーを errors に集める
    //   path:  "index.html#profile" や "tests/fixtures/xxx.html" など、プロジェクト直下からのパス
    //   mocks: [{ match: (url) => boolean, status, body }] 外部への通信に偽の応答を返す定義
    //   viewport: { width, height }
    async open(path, { mocks = [], viewport = { width: 1440, height: 900 } } = {}) {
      const page = await browser.newPage();
      await page.setViewport(viewport);
      const errors = [];
      const sent = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      await page.setRequestInterception(true);
      // ローカル以外の通信を判定し、偽の応答を返すか中断する
      page.on("request", (req) => {
        const url = req.url();
        if (url.startsWith(srv.baseUrl) || url.startsWith("data:") || url.startsWith("blob:")) {
          req.continue();
          return;
        }
        const mock = mocks.find((m) => m.match(url, req));
        // 偽の応答の定義が無いライブラリ読み込みは、そのまま通す
        if (!mock && isLibraryRequest(url, req.method())) {
          req.continue();
          return;
        }
        if (mock) {
          sent.push({ url, method: req.method(), body: req.postData() || "" });
          req.respond({
            status: mock.status ?? 200,
            contentType: mock.contentType ?? "application/json",
            headers: { "access-control-allow-origin": "*" },
            body: typeof mock.body === "string" ? mock.body : JSON.stringify(mock.body ?? {}),
          });
          return;
        }
        req.abort();
      });
      await page.goto(`${srv.baseUrl}/${path}`, { waitUntil: "load" });
      return { page, errors, sent };
    },
    // ブラウザとサーバを止める
    async close() {
      await browser.close();
      await srv.close();
    },
  };
}

// 指定ミリ秒待つ
export const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
