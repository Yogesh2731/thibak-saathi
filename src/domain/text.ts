const DEVANAGARI_ZERO = 0x0966;

export const toLatinDigits = (text: string) =>
  text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - DEVANAGARI_ZERO));

export const toMarathiDigits = (text: string) =>
  text.replace(/\d/g, (d) => String.fromCharCode(DEVANAGARI_ZERO + Number(d)));

/** Ignores extra spaces, Unicode variants and digit style, but never a real spelling difference. */
export const tidy = (text: string) => toLatinDigits(text.normalize("NFC")).replace(/\s+/g, " ").trim();

/** Reads "०.८०" or "0.80". Returns null for anything that is not a plain positive number. */
export function readNumber(text: string): number | null {
  const clean = toLatinDigits(text).replace(/,/g, "").trim();
  return /^\d{1,7}(\.\d+)?$/.test(clean) ? Number(clean) : null;
}
