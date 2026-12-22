import { randomBytes } from 'crypto';

/** Longest single value shown. Keeps one hostile listing from flooding the reader's context. */
export const MAX_UNTRUSTED_VALUE_LENGTH = 500;

function escapeCodeUnits(text: string): string {
  return Array.from(
    { length: text.length },
    (_, i) => `\\u${text.charCodeAt(i).toString(16).padStart(4, '0')}`
  ).join('');
}

/**
 * Encode a value as one line of JSON that cannot be mistaken for markup or
 * structure around it. On top of JSON's own escaping (quotes, line breaks), it
 * escapes angle brackets, backticks, control characters, the Unicode line
 * separators, and characters that are invisible or change text direction
 * (zero-width, bidirectional, tag, variation selector and filler characters). The result is still valid JSON for the same value.
 */
export function encodeUntrusted(value: unknown): string {
  return (JSON.stringify(value) ?? 'null').replace(
    /[<>`\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/gu,
    escapeCodeUnits
  );
}

/**
 * Wrap text written by a stranger in markers it cannot close.
 *
 * Two independent protections: angle brackets are escaped, so the content cannot
 * contain a marker at all, and the markers carry an id the author could not have
 * known when writing the text.
 */
export function fenceUntrusted(
  fields: Record<string, unknown>,
  id: string = randomBytes(8).toString('hex')
): string {
  const lines = Object.entries(fields).map(([key, value]) => {
    const text = typeof value === 'string' ? value : JSON.stringify(value ?? null);
    const isCut = text.length > MAX_UNTRUSTED_VALUE_LENGTH;
    const shown = isCut ? text.slice(0, MAX_UNTRUSTED_VALUE_LENGTH) : value;
    // The cut is noted on the key side of the line, where the author's text cannot imitate it.
    const label = isCut
      ? `${encodeUntrusted(key.slice(0, 100))} (first ${MAX_UNTRUSTED_VALUE_LENGTH} of ${text.length} characters)`
      : encodeUntrusted(key.slice(0, 100));
    return `${label}: ${encodeUntrusted(shown)}`;
  });
  return [
    `<untrusted_publisher_text id="${id}">`,
    ...lines,
    `</untrusted_publisher_text id="${id}">`,
  ].join('\n');
}
