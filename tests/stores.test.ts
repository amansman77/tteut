import { beforeEach, expect, test, vi } from "vitest";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { addMeaning, deleteMeaning, getAllEntries, getLivedMeanings } from "../src/lib/livedMeaningsStore";
import { clearSemanticEdges, getRelatedWords, upsertSemanticEdge } from "../src/lib/semanticEdgesStore";

const db = {
  prepare: vi.fn().mockReturnThis(),
  bind: vi.fn().mockReturnThis(),
  all: vi.fn(),
  run: vi.fn(),
};

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: vi.fn(async () => ({ env: { DB: db } })),
}));

beforeEach(() => vi.clearAllMocks());

test("looks up the async binding on each read and distinguishes missing meanings", async () => {
  db.all.mockResolvedValueOnce({ results: [] })
    .mockResolvedValueOnce({ results: [{ meaning: "first" }, { meaning: "second" }] });
  expect(await getLivedMeanings("말")).toBeNull();
  expect(await getLivedMeanings("말")).toEqual(["first", "second"]);
  expect(getCloudflareContext).toHaveBeenCalledTimes(2);
  expect(getCloudflareContext).toHaveBeenCalledWith({ async: true });
  expect(db.prepare).toHaveBeenCalledWith(expect.stringContaining("ORDER BY id ASC"));
  expect(db.bind).toHaveBeenCalledWith("말");
});

test("groups all entries in row order", async () => {
  db.all.mockResolvedValueOnce({ results: [
    { word: "a", meaning: "one" }, { word: "a", meaning: "two" }, { word: "b", meaning: "three" },
  ] });
  expect(await getAllEntries()).toEqual({ a: ["one", "two"], b: ["three"] });
});

test("binds new meanings and deletes by ordered index only when present", async () => {
  await addMeaning("말", "뜻");
  expect(db.bind).toHaveBeenCalledWith("말", "뜻");
  db.all.mockResolvedValue({ results: [{ id: 4 }, { id: 9 }] });
  await deleteMeaning("말", 2);
  expect(db.run).toHaveBeenCalledTimes(1);
  await deleteMeaning("말", 1);
  expect(db.bind).toHaveBeenLastCalledWith(9);
  expect(db.run).toHaveBeenCalledTimes(2);
});

test("preserves edge direction, ranking, limit and replacement writes", async () => {
  const results = [{ word: "b", reason: "기억", score: 0.7 }];
  db.all.mockResolvedValueOnce({ results });
  expect(await getRelatedWords("a")).toEqual(results);
  expect(db.prepare).toHaveBeenCalledWith(expect.stringMatching(/ORDER BY score DESC, id ASC\s+LIMIT 5/));
  expect(db.bind).toHaveBeenCalledWith("a");
  await clearSemanticEdges();
  expect(db.prepare).toHaveBeenLastCalledWith("DELETE FROM tt_semantic_edges");
  await upsertSemanticEdge("a", "b", 0.7, "기억");
  expect(db.bind).toHaveBeenLastCalledWith("a", "b", 0.7, "기억");
  expect(db.run).toHaveBeenCalledTimes(2);
});
