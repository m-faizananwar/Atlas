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

import { isProviderAvailabilityError } from "@/lib/agents/model-provider";

type EmbeddingProvider = "openai" | "gemini";
const OPENAI_EMBED_URL = "https://api.openai.com/v1/embeddings";
const GEMINI_EMBED_URL = "https://generativelanguage.googleapis.com/v1beta/openai/embeddings";
// GitHub free text can carry the odd very long line; keep each input bounded so
// one pathological commit body cannot blow the token budget for the batch.
const MAX_CHARS_PER_INPUT = 2000;

export type Embedded<T> = {
  item: T;
  text: string;
  vector: number[];
  provider: EmbeddingProvider;
  model: string;
};

function embeddingConfig(provider: EmbeddingProvider) {
  if (provider === "openai") {
    return {
      apiKey: process.env.OPENAI_API_KEY?.trim(),
      model: process.env.OPENAI_EMBED_MODEL || "text-embedding-3-small",
      url: OPENAI_EMBED_URL,
    };
  }
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim(),
    model: process.env.GEMINI_EMBED_MODEL || "gemini-embedding-2-preview",
    url: GEMINI_EMBED_URL,
  };
}

async function requestEmbeddings(provider: EmbeddingProvider, texts: string[]) {
  const config = embeddingConfig(provider);
  if (!config.apiKey) throw new Error(`${provider.toUpperCase()} embedding credentials are not configured`);

  const response = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      input: texts.map((t) => t.slice(0, MAX_CHARS_PER_INPUT)),
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`${provider} embeddings API ${response.status}: ${detail.slice(0, 200)}`);
  }
  const json = (await response.json()) as { data: Array<{ embedding: number[]; index: number }> };
  // The API preserves input order via `index`; sort defensively rather than
  // trusting array position.
  return {
    vectors: json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding),
    provider,
    model: config.model,
  };
}

async function embedTexts(texts: string[], requiredProvider?: EmbeddingProvider) {
  if (texts.length === 0) {
    return {
      vectors: [] as number[][],
      provider: (requiredProvider ?? "openai") as EmbeddingProvider,
      model: "",
    };
  }
  if (requiredProvider) return requestEmbeddings(requiredProvider, texts);

  if (process.env.OPENAI_API_KEY?.trim()) {
    try {
      return await requestEmbeddings("openai", texts);
    } catch (error) {
      if (!process.env.GEMINI_API_KEY?.trim() || !isProviderAvailabilityError(error)) throw error;
    }
  }
  if (process.env.GEMINI_API_KEY?.trim()) return requestEmbeddings("gemini", texts);
  throw new Error("Configure OPENAI_API_KEY or GEMINI_API_KEY for semantic search");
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
  const embedded = await embedTexts(texts);
  return items.map((item, i) => ({
    item,
    text: texts[i],
    vector: embedded.vectors[i],
    provider: embedded.provider,
    model: embedded.model,
  }));
}

/** Rank an index against a query, returning the top-k most similar items. */
export async function search<T>(
  index: Embedded<T>[],
  query: string,
  k = 12,
): Promise<Array<{ item: T; score: number }>> {
  if (index.length === 0) return [];
  const embedded = await embedTexts([query], index[0].provider);
  if (embedded.model !== index[0].model) {
    throw new Error("Embedding model changed after the index was built; rebuild the Engineering Memory index");
  }
  const [queryVector] = embedded.vectors;
  return index
    .map((entry) => ({ item: entry.item, score: cosineSimilarity(queryVector, entry.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
