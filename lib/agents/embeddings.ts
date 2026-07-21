import "server-only";

/**
 * Embeddings for semantic retrieval over a repository's engineering context.
 *
 * Retrieval used to be exact-string match on a slugified root-cause sentence,
 * which only ever matched a byte-identical incident — brittle enough to be
 * useless on real history. This embeds the context and the query into the same
 * vector space and ranks by cosine similarity, so "how did the cache break"
 * finds the commit that touched the cache even when no words overlap.
 *
 * It also bounds what reaches the reasoning model: instead of stuffing every
 * commit and pull request into the prompt, only the passages closest to the
 * question are sent. That is what keeps the query cheap while the context stays
 * maximal — the whole corpus is considered, a small relevant slice is spent.
 *
 * text-embedding-3-small is used through the REST API directly (there is no raw
 * OpenAI SDK in the project, only the Agents and Codex SDKs). Inputs are batched
 * into one request; the model tolerates thousands of inputs per call, far more
 * than a repository's recent history produces.
 */

const EMBED_MODEL = process.env.OPENAI_EMBED_MODEL || "text-embedding-3-small";
const EMBED_URL = "https://api.openai.com/v1/embeddings";
// GitHub free text can carry the odd very long line; keep each input bounded so
// one pathological commit body cannot blow the token budget for the batch.
const MAX_CHARS_PER_INPUT = 2000;

export type Embedded<T> = { item: T; text: string; vector: number[] };

async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set.");

  const response = await fetch(EMBED_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: EMBED_MODEL,
      input: texts.map((t) => t.slice(0, MAX_CHARS_PER_INPUT)),
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Embeddings API ${response.status}: ${detail.slice(0, 200)}`);
  }
  const json = (await response.json()) as { data: Array<{ embedding: number[]; index: number }> };
  // The API preserves input order via `index`; sort defensively rather than
  // trusting array position.
  return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

/** Cosine similarity. text-embedding-3 vectors are not guaranteed unit-norm. */
export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Build a reusable embedding index over a set of items. Each item contributes
 * one text passage; the index is embedded once and can be queried many times,
 * so repeated searches in a conversation do not re-embed the corpus.
 */
export async function buildIndex<T>(
  items: T[],
  toText: (item: T) => string,
): Promise<Embedded<T>[]> {
  const texts = items.map(toText);
  const vectors = await embedTexts(texts);
  return items.map((item, i) => ({ item, text: texts[i], vector: vectors[i] }));
}

/** Rank an index against a query, returning the top-k most similar items. */
export async function search<T>(
  index: Embedded<T>[],
  query: string,
  k = 12,
): Promise<Array<{ item: T; score: number }>> {
  if (index.length === 0) return [];
  const [queryVector] = await embedTexts([query]);
  return index
    .map((entry) => ({ item: entry.item, score: cosineSimilarity(queryVector, entry.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
