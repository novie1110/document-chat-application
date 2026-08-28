import { EMBEDDING_DIMENSIONS } from "@/lib/constants";

function fnv1a(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function addFeature(vector: Float64Array, feature: string, weight: number) {
  const hash = fnv1a(feature);
  const index = hash % EMBEDDING_DIMENSIONS;
  const sign = (hash & 1) === 0 ? 1 : -1;
  vector[index] += sign * weight;
}

export function embedText(text: string) {
  const vector = new Float64Array(EMBEDDING_DIMENSIONS);
  const normalized = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (!normalized) return Array.from(vector);

  const tokens = normalized.split(/[^a-z0-9]+/).filter((token) => token.length > 1);

  for (const token of tokens) {
    addFeature(vector, `t:${token}`, 1);
    if (token.length >= 3) {
      for (let i = 0; i <= token.length - 3; i += 1) {
        addFeature(vector, `c:${token.slice(i, i + 3)}`, 0.35);
      }
    }
  }

  for (let i = 0; i < tokens.length - 1; i += 1) {
    addFeature(vector, `b:${tokens[i]}_${tokens[i + 1]}`, 0.8);
  }

  let norm = 0;
  for (const value of vector) norm += value * value;
  norm = Math.sqrt(norm);
  if (norm === 0) return Array.from(vector);

  return Array.from(vector, (value) => value / norm);
}

export async function embedQuery(value: string) {
  return embedText(value);
}

export async function embedChunks(values: string[]) {
  return values.map((value) => embedText(value));
}
