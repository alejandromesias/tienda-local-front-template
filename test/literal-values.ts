/** Escapes text for use inside a regular expression. */
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The literal spellings of the threshold and the surcharge that copy must not hold: "$30", "$30.00",
 * "6%" or "6 %". A longer number ("$300", "16%") is another value and passes.
 */
export function literalValues(threshold: number, surcharge: number): RegExp {
  const dollars = escaped(`$${Math.trunc(threshold)}`);
  const cents = escaped(`.${threshold.toFixed(2).split('.')[1]}`);
  const percent = escaped(String(surcharge));
  return new RegExp(
    `${dollars}(?:${cents})?(?!\\d|\\.\\d)|(?<![\\d.,])${percent}\\s?%`,
  );
}
