import { expect, test } from "vitest";
import { generateSemanticEdges } from "../src/lib/semanticEdgeGenerator";

test("ignores stop words, single syllables and non-Korean tokens", () => {
  const meanings = ["사람이 있는 곳 home"];
  expect(generateSemanticEdges([{ word: "a", meanings }, { word: "b", meanings }])).toEqual([]);
});

test("counts distinct contained roots and keeps source order in each direction", () => {
  expect(generateSemanticEdges([
    { word: "a", meanings: ["마음속 마음", "기억"] },
    { word: "b", meanings: ["기억을 마음"] },
    { word: "c", meanings: ["기억"] },
  ])).toEqual([
    { fromWord: "a", toWord: "b", score: 0.9, reason: "마음, 기억" },
    { fromWord: "a", toWord: "c", score: 0.7, reason: "기억" },
    { fromWord: "b", toWord: "a", score: 0.9, reason: "기억, 마음" },
    { fromWord: "b", toWord: "c", score: 0.7, reason: "기억" },
    { fromWord: "c", toWord: "a", score: 0.7, reason: "기억" },
    { fromWord: "c", toWord: "b", score: 0.7, reason: "기억" },
  ]);
});

test("caps scores at one and only shows the first two roots", () => {
  const meanings = ["아침 저녁 새벽"];
  const edges = generateSemanticEdges([{ word: "a", meanings }, { word: "b", meanings }]);
  expect(edges[0]).toEqual({ fromWord: "a", toWord: "b", score: 1, reason: "아침, 저녁" });
});
