interface WordData {
  word: string;
  meanings: string[];
}

export interface EdgeCandidate {
  fromWord: string;
  toWord: string;
  score: number;
  reason: string;
}

// Boilerplate and grammatical noise common to all 뜨읏 meanings
const STOP_TOKENS = new Set([
  '어떤', '사람에게', '사람에', '것이다', '것이고', '것이며',
  '이다', '하다', '있다', '없다', '않다', '되다',
  '하는', '있는', '없는', '않는', '되는',
  '이고', '이며', '이라', '이나', '이어',
  '에게', '에서', '으로', '에도', '에는',
  '하지', '않고', '있어', '없어',
  '사람과', '사람들', '사람을', '사람이', '사람은',
]);

function extractTokens(meanings: string[]): string[] {
  const text = meanings.join(' ');
  const words = text.match(/[가-힣]{2,}/g) ?? [];
  return words.filter((w) => !STOP_TOKENS.has(w));
}

// Tokens already contain at least two syllables. Keep source order for the reason.
function sharedRoots(source: string[], target: string[]): Set<string> {
  const roots = new Set<string>();
  for (const left of source) {
    for (const right of target) {
      if (left.includes(right)) roots.add(right);
      else if (right.includes(left)) roots.add(left);
    }
  }
  return roots;
}

export function generateSemanticEdges(words: WordData[]): EdgeCandidate[] {
  const tokenMap = new Map(words.map(({ word, meanings }) => [word, extractTokens(meanings)]));
  const edges: EdgeCandidate[] = [];

  for (const [i, { word: fromWord }] of words.entries()) {
    const source = tokenMap.get(fromWord)!;
    for (const [j, { word: toWord }] of words.entries()) {
      if (i === j) continue;

      const roots = sharedRoots(source, tokenMap.get(toWord)!);
      if (!roots.size) continue;

      edges.push({
        fromWord,
        toWord,
        score: Math.min(1, 0.5 + roots.size * 0.2),
        reason: [...roots].slice(0, 2).join(', '),
      });
    }
  }

  return edges;
}
