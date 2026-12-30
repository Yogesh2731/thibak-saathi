import { toLatinDigits } from "@/domain/text";

const numbersIn = (text: string): string[] =>
  (toLatinDigits(text).replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));

/** Numbers that the AI wrote but nobody gave it. A made-up amount or area must never reach the officer. */
export function inventedNumbers(answer: string, given: string): string[] {
  const known = new Set(numbersIn(given));
  return [...new Set(numbersIn(answer))].filter((n) => !known.has(n));
}
