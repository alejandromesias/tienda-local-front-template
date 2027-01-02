/** Escapes text for use inside a regular expression. */
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The literal spellings of the threshold and the surcharge that copy must not hold: "$30", "$30.00",
 * "6%" or "6 %". A longer number ("$300", "16%") is another value and passes. An amount the store does not
 * have has no spelling.
 */
export function literalValues(threshold?: number, surcharge?: number): RegExp {
  const spellings: string[] = [];
  if (threshold !== undefined) {
    const dollars = escaped(`$${Math.trunc(threshold)}`);
    const cents = escaped(`.${threshold.toFixed(2).split('.')[1]}`);
    spellings.push(`${dollars}(?:${cents})?(?!\\d|\\.\\d)`);
  }
  if (surcharge !== undefined)
    spellings.push(`(?<![\\d.,])${escaped(String(surcharge))}\\s?%`);
  // With no amount at all, a pattern that matches nothing.
  return new RegExp(spellings.join('|') || '(?!)');
}
