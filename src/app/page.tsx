import { getCloudflareContext } from "@opennextjs/cloudflare";
import { SITE_URL } from "@/lib/config";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "뜨읏",
  url: SITE_URL,
  inLanguage: "ko",
  description: "단어의 사전적 의미와 사람들이 삶에서 경험하고 기록한 살아낸 뜻을 함께 볼 수 있습니다.",
  publisher: {
    "@type": "Organization",
    name: "yetimates",
  },
};

export default async function Home() {
  const { env } = await getCloudflareContext({ async: true });

  const [wordRows, recentRows, demandRows] = await Promise.all([
    env.DB.prepare(
      "SELECT word, COUNT(*) as cnt FROM tt_lived_meanings GROUP BY word ORDER BY cnt DESC, MAX(id) DESC LIMIT 10"
    ).all<{ word: string; cnt: number }>(),
    env.DB.prepare(
      "SELECT word, meaning FROM tt_lived_meanings ORDER BY id DESC LIMIT 5"
    ).all<{ word: string; meaning: string }>(),
    env.DB.prepare(
      "SELECT normalized_word as word, search_count as searchCount FROM tt_search_demands WHERE fulfilled = 0 ORDER BY search_count DESC, last_seen_at DESC LIMIT 5"
    ).all<{ word: string; searchCount: number }>(),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <HomeClient
        discoveryWords={wordRows.results.map((r) => r.word)}
        recentMeanings={recentRows.results}
        demandWords={demandRows.results}
      />
    </>
  );
}
