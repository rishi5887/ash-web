import type { ComplaintCategory, ComplaintSummary, DuplicateMatch } from '../types';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'by', 'for',
  'from', 'has', 'have', 'he', 'in', 'is', 'it', 'its', 'near', 'of', 'on',
  'or', 'that', 'the', 'there', 'this', 'to', 'very', 'was', 'were', 'with',
  'please', 'issue', 'problem', 'campus', 'vtu', 'kalaburagi', 'block', 'area',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function buildTfVector(tokens: string[], idf: Map<string, number>): Map<string, number> {
  const tf = new Map<string, number>();
  for (const t of tokens) {
    tf.set(t, (tf.get(t) ?? 0) + 1);
  }
  const vec = new Map<string, number>();
  const len = tokens.length || 1;
  for (const [term, count] of tf.entries()) {
    vec.set(term, (count / len) * (idf.get(term) ?? 1));
  }
  return vec;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const val of a.values()) normA += val * val;
  for (const val of b.values()) normB += val * val;
  if (normA === 0 || normB === 0) return 0;

  for (const [term, valA] of a.entries()) {
    const valB = b.get(term);
    if (valB !== undefined) dot += valA * valB;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface DuplicateCandidateInput {
  title: string;
  description: string;
  location: string;
  category: ComplaintCategory;
}

/**
 * Browser-side TF-IDF + cosine similarity duplicate detector over sanitized
 * complaintSummaries (non-PII). Returns up to 5 matches above threshold.
 */
export function detectDuplicates(
  input: DuplicateCandidateInput,
  existingSummaries: ComplaintSummary[],
  thresholdPercent = 35
): DuplicateMatch[] {
  const activeSummaries = existingSummaries.filter((s) => s.status !== 'Resolved');
  if (activeSummaries.length === 0) return [];

  const queryText = `${input.title} ${input.description} ${input.location}`;
  const queryTokens = tokenize(queryText);
  if (queryTokens.length === 0) return [];

  const docsTokens = activeSummaries.map((item) =>
    tokenize(`${item.title} ${item.description} ${item.location}`)
  );

  // Compute IDF across query + existing summaries
  const totalDocs = docsTokens.length + 1;
  const docFreq = new Map<string, number>();
  for (const tokens of [queryTokens, ...docsTokens]) {
    const unique = new Set(tokens);
    for (const term of unique) {
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
  }
  const idf = new Map<string, number>();
  for (const [term, freq] of docFreq.entries()) {
    idf.set(term, Math.log((totalDocs + 1) / (freq + 1)) + 1);
  }

  const queryVec = buildTfVector(queryTokens, idf);

  const scored: DuplicateMatch[] = [];
  activeSummaries.forEach((summary, idx) => {
    const docVec = buildTfVector(docsTokens[idx], idf);
    let score = cosineSimilarity(queryVec, docVec) * 100;

    // Gentle structured signal bonus for exact same category & location
    if (summary.category === input.category) score += 12;
    if (summary.location.trim().toLowerCase() === input.location.trim().toLowerCase()) {
      score += 18;
    }

    const bounded = Math.min(99, Math.round(score));
    if (bounded >= thresholdPercent) {
      scored.push({
        complaintId: summary.complaintId,
        docId: summary.id,
        similarity: bounded,
        status: summary.status,
        location: summary.location.slice(0, 120),
        title: summary.title.slice(0, 140),
        upvoteCount: summary.upvoteCount ?? 0,
      });
    }
  });

  return scored
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);
}
