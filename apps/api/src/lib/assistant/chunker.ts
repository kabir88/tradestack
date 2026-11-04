export interface ChunkOptions {
  /** Target maximum characters per chunk. */
  maxChars?: number;
  /** Characters carried over from the end of the previous chunk. */
  overlap?: number;
}

const DEFAULT_MAX = 1200;
const DEFAULT_OVERLAP = 150;

/** Normalises line endings, strips control characters and collapses blank runs. */
export function normaliseText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    // Zero-width and bidi control characters are a common way to hide instructions.
    .replace(/[​-‏‪-‮⁠-⁤﻿]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitLongParagraph(paragraph: string, maxChars: number): string[] {
  const sentences = paragraph.match(/[^.!?\n]+(?:[.!?]+|\n|$)/g) ?? [paragraph];
  const parts: string[] = [];
  let current = '';

  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;

    if (sentence.length > maxChars) {
      if (current) { parts.push(current); current = ''; }
      for (let i = 0; i < sentence.length; i += maxChars) {
        parts.push(sentence.slice(i, i + maxChars));
      }
      continue;
    }

    if ((current ? current.length + 1 : 0) + sentence.length > maxChars) {
      parts.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) parts.push(current);
  return parts;
}

/**
 * Splits text on paragraph boundaries, packing paragraphs into chunks of at
 * most `maxChars` (plus overlap). Paragraphs longer than the limit are split
 * on sentence boundaries, and as a last resort on fixed widths.
 */
export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const maxChars = options.maxChars ?? DEFAULT_MAX;
  const overlap = Math.min(options.overlap ?? DEFAULT_OVERLAP, Math.floor(maxChars / 2));
  const clean = normaliseText(text);
  if (!clean) return [];

  const units = clean
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap((p) => (p.length > maxChars ? splitLongParagraph(p, maxChars) : [p]));

  const chunks: string[] = [];
  let current = '';

  for (const unit of units) {
    const candidate = current ? `${current}\n\n${unit}` : unit;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) chunks.push(current);
    const tail = overlap > 0 && current ? current.slice(-overlap).replace(/^\S*\s/, '') : '';
    current = tail ? `${tail}\n\n${unit}` : unit;
  }
  if (current) chunks.push(current);

  return chunks;
}
