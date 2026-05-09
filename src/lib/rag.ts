import type { RetrievedChunk, UserDocument } from "@/lib/types";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "that",
  "the",
  "this",
  "to",
  "with",
  "you",
  "your"
]);

type RawChunk = Omit<RetrievedChunk, "score">;

function tokenize(input: string) {
  return input
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter((word) => word.length > 2 && !STOP_WORDS.has(word)) ?? [];
}

function vectorize(input: string) {
  const counts = new Map<string, number>();

  for (const token of tokenize(input)) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return counts;
}

function cosineSimilarity(left: Map<string, number>, right: Map<string, number>) {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;

  for (const value of left.values()) {
    leftNorm += value * value;
  }

  for (const [key, value] of right) {
    rightNorm += value * value;
    dot += value * (left.get(key) ?? 0);
  }

  if (!leftNorm || !rightNorm) {
    return 0;
  }

  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

function chunkText(document: { title: string; source: string; content: string }): RawChunk[] {
  const paragraphs = document.content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const units = paragraphs.length ? paragraphs : [document.content];

  return units.flatMap((paragraph, index) => {
    const words = paragraph.split(/\s+/);
    const chunks: RawChunk[] = [];

    for (let start = 0; start < words.length; start += 120) {
      const slice = words.slice(start, start + 140).join(" ");
      chunks.push({
        id: `${document.source}-${index}-${start}`,
        title: document.title,
        source: document.source,
        content: slice
      });
    }

    return chunks;
  });
}

export function retrieveContext(question: string, documents: UserDocument[], limit = 4): RetrievedChunk[] {
  if (!documents.length) {
    return [];
  }

  const questionVector = vectorize(question);
  const userKnowledge = documents.map((document) => ({
    title: document.name,
    source: `upload/${document.name}`,
    content: document.content
  }));

  return userKnowledge
    .flatMap(chunkText)
    .map((chunk) => ({
      ...chunk,
      score: cosineSimilarity(questionVector, vectorize(`${chunk.title} ${chunk.content}`))
    }))
    .filter((chunk) => chunk.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}

export function formatContext(chunks: RetrievedChunk[]) {
  if (!chunks.length) {
    return "No relevant retrieved context was found.";
  }

  return chunks
    .map((chunk, index) => {
      return `[${index + 1}] ${chunk.title} (${chunk.source})\n${chunk.content}`;
    })
    .join("\n\n");
}
