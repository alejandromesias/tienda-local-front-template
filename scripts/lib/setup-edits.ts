// Changes one value in the text of a file, in place: comments, order and quoting of the rest stay as they are. Each
// function throws when it cannot find where the value goes, so that no change is lost without a word.

// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';

const escapeRegExp = (text: string): string =>
  text.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&');

const byHand = (what: string, file: string): Error =>
  new Error(`${file}: "${what}" was not found. Change it by hand.`);

const yamlValue = (text: string, key: string): unknown =>
  (load(text) as Record<string, unknown> | null | undefined)?.[key];

/** A text of a YAML file's top level; empty when it has none. */
export function yamlText(text: string, key: string): string {
  const value = yamlValue(text, key);
  return typeof value === 'string' ? value : '';
}

/** The YAML with the top-level text `key` set. A missing key is added at the end, unless there is nothing to say. */
export function setYamlText(
  text: string,
  key: string,
  value: string,
  file: string,
): string {
  if (yamlText(text, key) === value) return text;
  const line = new RegExp(
    `^${escapeRegExp(key)}:[ \\t]*(?:"(?:[^"\\\\]|\\\\.)*"|'(?:[^']|'')*'|[^#\\r\\n]*?)([ \\t]+#.*)?(?=\\r?$)`,
    'm',
  );
  const written = `${key}: ${JSON.stringify(value)}`;
  const next = line.test(text)
    ? text.replace(line, (_, comment = '') => `${written}${comment}`)
    : `${text.replace(/\n?$/, '\n')}${written}\n`;
  // A value over several lines would leave its other lines behind, and a key in quotes would be there twice.
  let held: unknown;
  try {
    held = yamlValue(next, key);
  } catch {
    throw byHand(key, file);
  }
  if (held !== value) throw byHand(key, file);
  return next;
}

const jsonLine = (key: string): RegExp =>
  new RegExp(
    `^([ \\t]*"${escapeRegExp(key)}"[ \\t]*:[ \\t]*)"((?:[^"\\\\]|\\\\.)*)"`,
    'm',
  );

/** The first text `key` of a JSON or JSONC file that stands on a line of its own. */
export function jsonText(text: string, key: string, file: string): string {
  const found = jsonLine(key).exec(text)?.[2];
  if (found === undefined) throw byHand(key, file);
  return JSON.parse(`"${found}"`) as string;
}

export function setJsonText(
  text: string,
  key: string,
  value: string,
  file: string,
): string {
  if (jsonText(text, key, file) === value) return text;
  return text.replace(
    jsonLine(key),
    (_, start: string) => `${start}${JSON.stringify(value)}`,
  );
}

const constant = (name: string): RegExp =>
  new RegExp(
    `(export const ${escapeRegExp(name)}(?::[^=\\n]*)? =)\\s*'((?:[^'\\\\\\n]|\\\\.)*)';`,
  );

/** The value of `export const name = '…';`. */
export function constantText(text: string, name: string, file: string): string {
  const found = constant(name).exec(text)?.[2];
  if (found === undefined) throw byHand(name, file);
  return found.replace(/\\(.)/g, '$1');
}

/** The width of a line, as the formatter keeps it. */
const LINE_WIDTH = 80;

export function setConstantText(
  text: string,
  name: string,
  value: string,
  file: string,
): string {
  if (constantText(text, name, file) === value) return text;
  const quoted = `'${value.replace(/[\\']/g, '\\$&')}';`;
  return text.replace(constant(name), (_, start: string) => {
    const oneLine = `${start} ${quoted}`;
    // The formatter puts a value that does not fit on the next line.
    return oneLine.length > LINE_WIDTH ? `${start}\n  ${quoted}` : oneLine;
  });
}

/** A product file with every SKU that starts with the prefix `from` starting with `to`, in `{ sku: … }` too. */
export function setSkuPrefix(text: string, from: string, to: string): string {
  return text.replace(
    new RegExp(
      `((?:^[ \\t]*(?:- )?|[{,][ \\t]*)sku:[ \\t]*["']?)${escapeRegExp(from)}-`,
      'gm',
    ),
    (_, start: string) => `${start}${to}-`,
  );
}
