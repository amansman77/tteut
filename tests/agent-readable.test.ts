import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import RootLayout from "../src/app/layout";
import Home from "../src/app/page";
import WordPage from "../src/app/word/[word]/page";

vi.mock("@opennextjs/cloudflare", () => {
  const statement = {
    bind: () => statement,
    all: async () => ({ results: [] }),
    run: async () => ({}),
  };
  return {
    getCloudflareContext: async () => ({
      env: { DB: { prepare: () => statement } },
    }),
  };
});
vi.mock("../src/app/HomeClient", () => ({ default: () => null }));
vi.mock("../src/app/word/[word]/WordClient", () => ({ default: () => null }));
vi.mock("next/font/google", () => ({ Geist: () => ({ variable: "geist" }) }));
vi.mock("@/lib/dictionary", () => ({ fetchDictionary: async () => null }));
vi.mock("@/lib/notify", () => ({ notifyMissingWord: vi.fn() }));
vi.mock("@/lib/config", () => ({ SITE_URL: "https://tteut.yetimates.com" }));

test.each([
  ["home", Home, "WebSite"],
  [
    "word",
    () => WordPage({ params: Promise.resolve({ word: "사랑" }), searchParams: Promise.resolve({}) }),
    "WebPage",
  ],
] as const)("renders valid JSON-LD in the %s page HTML", async (_page, render, type) => {
  const html = renderToStaticMarkup(RootLayout({ children: await render() }));
  const blocks = Array.from(
    html.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ([, content]) => JSON.parse(content),
  );

  expect(blocks.map((block) => block["@type"])).toContain(type);
  for (const block of blocks) {
    expect(block["@context"]).toBe("https://schema.org");
    expect(block["@type"]).toEqual(expect.any(String));
  }
  if (type === "WebSite") {
    expect(blocks.find((block) => block["@type"] === type).publisher).toEqual({
      "@type": "Organization",
      name: "yetimates",
    });
  }
});

test("llms.txt has a heading, a summary, and links to served pages or files", () => {
  const guide = readFileSync("public/llms.txt", "utf8");
  expect(guide).toMatch(/^# \S/);
  expect(guide).toMatch(/^> \S/m);

  const items = guide.split(/\r?\n/).filter((line) => line.startsWith("- "));
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    const match = /^- \[[^\]]+\]\((https:\/\/[^\s)]+)\): \S/.exec(item);
    expect(match, item).not.toBeNull();
    const url = new URL(match![1]);
    if (url.origin !== "https://tteut.yetimates.com") continue;

    const pathname = decodeURIComponent(url.pathname);
    const publicFile = resolve("public", `.${pathname}`);
    const route = /^\/word\/[^/]+\/?$/.test(pathname) ? "/word/[word]" : pathname;
    const pageFile = resolve("src/app", `.${route}`, "page.tsx");
    const served = [publicFile, pageFile].some((file) => existsSync(file) && statSync(file).isFile());
    expect(served, url.href).toBe(true);
  }
});
