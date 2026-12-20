import { parseHanja, HanjaChar } from "./hanjaLookup";

interface StdictSense {
  definition: string;
  type: string;
}

interface StdictItem {
  word: string;
  pos: string;
  origin?: string;
  sense: StdictSense | StdictSense[];
}

interface StdictResponse {
  channel: {
    total: number;
    item?: StdictItem | StdictItem[];
  };
}

export interface DictionaryResult {
  definitions: string[];
  hanja: string | null;
  hanjaChars: HanjaChar[];
}

export async function fetchDictionary(word: string): Promise<DictionaryResult | null> {
  const apiKey = process.env.STDICT_API_KEY;
  const certKeyNo = process.env.STDICT_CERT_KEY_NO ?? "9128";
  if (!apiKey) return null;

  const params = new URLSearchParams({
    certkey_no: certKeyNo,
    key: apiKey,
    type_search: "search",
    req_type: "json",
    q: word,
  });

  try {
    const res = await fetch(`https://stdict.korean.go.kr/api/search.do?${params.toString()}`);
    return parseDictionaryResponse(await res.text());
  } catch {
    return null;
  }
}

function formatDefinitions(item: StdictItem): string[] {
  const senses = Array.isArray(item.sense) ? item.sense : [item.sense];
  return senses
    .filter((sense) => sense.type === "일반어" || sense.type === "전문어")
    .map((sense) => `(${item.pos}) ${sense.definition}`);
}

function parseDictionaryResponse(text: string): DictionaryResult | null {
  if (!text.trim()) return null;

  const { channel }: StdictResponse = JSON.parse(text);
  if (!channel.item || channel.total === 0) return null;

  const items = Array.isArray(channel.item) ? channel.item : [channel.item];
  const definitions = items.flatMap(formatDefinitions).slice(0, 2);
  if (definitions.length === 0) return null;

  // The first origin can come from an item outside the displayed definitions.
  const hanja = items.find((item) => item.origin)?.origin ?? null;
  return {
    definitions,
    hanja,
    hanjaChars: hanja ? parseHanja(hanja) : [],
  };
}
