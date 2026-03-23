export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function normalizeNullableText(value: unknown) {
  if (typeof value !== "string") {
    if (value === null || value === undefined) {
      return null;
    }
    const stringValue = String(value).trim();
    return stringValue.length > 0 ? stringValue : null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeWordKey(value: string) {
  return value.trim().toLowerCase();
}

export function shuffle<T>(items: T[]) {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function formatMeaningLabel(meaning: {
  wordClass: string | null;
  meaning: string;
}) {
  return meaning.wordClass ? `${meaning.wordClass}: ${meaning.meaning}` : meaning.meaning;
}

export function getWordMeaningLabels(word: {
  meanings: Array<{
    wordClass: string | null;
    meaning: string;
  }>;
}) {
  return [...new Set(word.meanings.map((meaning) => formatMeaningLabel(meaning)))];
}

export function formatPercent(value: number) {
  return `${Math.round(value)}%`;
}
