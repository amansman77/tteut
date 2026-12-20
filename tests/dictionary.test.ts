import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { fetchDictionary } from "../src/lib/dictionary";

beforeEach(() => {
  vi.stubEnv("STDICT_API_KEY", "fixture");
  vi.stubEnv("STDICT_CERT_KEY_NO", "1");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function respond(body: string) {
  vi.stubGlobal("fetch", async () => new Response(body));
}

test("formats a single item and sense without an origin", async () => {
  const item = { pos: "명사", sense: { type: "일반어", definition: "뜻" } };
  respond(JSON.stringify({ channel: { total: 1, item } }));
  expect(await fetchDictionary("말")).toEqual({
    definitions: ["(명사) 뜻"], hanja: null, hanjaChars: [],
  });
});

test("keeps the first origin even after reaching the definition limit", async () => {
  const item = [
    { pos: "명사", sense: [
      { type: "방언", definition: "제외" },
      { type: "전문어", definition: "하나" },
      { type: "일반어", definition: "둘" },
    ] },
    { origin: "心?", pos: "명사", sense: { type: "일반어", definition: "셋" } },
    { origin: "家", sense: [] },
  ];
  respond(JSON.stringify({ channel: { total: 3, item } }));
  expect(await fetchDictionary("심")).toEqual({
    definitions: ["(명사) 하나", "(명사) 둘"],
    hanja: "心?",
    hanjaChars: [{ char: "心", meaning: "마음", reading: "심" }],
  });
});

test.each([" ", "invalid", "{}", '{"channel":{"total":0}}',
  '{"channel":{"total":1,"item":{"sense":{"type":"방언"}}}}',
])("returns null for unusable response %s", async (body) => {
  respond(body);
  expect(await fetchDictionary("말")).toBeNull();
});
