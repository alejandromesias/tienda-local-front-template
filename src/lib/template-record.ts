/**
 * The record of the template a store comes from: template.json at the root (docs/store-and-core.md). The setup command
 * fills it in. The build and the checks read it to tell the template from a store that was set up.
 *
 * It imports only Node built-ins: the checks run it with plain Node, some with nothing installed.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const RECORD_FILE = 'template.json';

/** The saved-data keys the record holds, by the names they have in src/store.config.ts. */
export const SAVED_KEY_NAMES = [
  'CART_KEY',
  'ORDERS_KEY',
  'LEGACY_ORDER_KEY',
  'THEME_KEY',
] as const;

export type SavedKeyName = (typeof SAVED_KEY_NAMES)[number];

/** `none` is the template itself; `store` and `demo` are a copy that was set up. */
const SETUPS = ['none', 'store', 'demo'] as const;

export interface TemplateRecord {
  /** The template's repository, as owner/name. */
  readonly repository: string;
  readonly version: string;
  /** The template's commit the store was made from; empty in the template, or when it is not known. */
  readonly commit: string;
  readonly setup: (typeof SETUPS)[number];
  readonly savedDataKeys: Readonly<Record<SavedKeyName, string>>;
  /** Texts of the example store that a store must not publish. */
  readonly exampleTexts: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

/** The record a text holds, or nothing when any part of it is missing or wrong. */
export function parseTemplateRecord(text: string): TemplateRecord | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(value)) return undefined;
  const { repository, version, commit, setup, savedDataKeys, exampleTexts } =
    value;
  const kind = SETUPS.find((candidate) => candidate === setup);
  if (
    !isText(repository) ||
    !isText(version) ||
    typeof commit !== 'string' ||
    kind === undefined ||
    !isRecord(savedDataKeys) ||
    !SAVED_KEY_NAMES.every((name) => isText(savedDataKeys[name])) ||
    !Array.isArray(exampleTexts) ||
    !exampleTexts.every(isText)
  ) {
    return undefined;
  }
  return {
    repository,
    version,
    commit,
    setup: kind,
    savedDataKeys: savedDataKeys as Record<SavedKeyName, string>,
    exampleTexts,
  };
}

/** The record of the checkout at `root`, or nothing when it has none that can be read. */
export function readTemplateRecord(root: string): TemplateRecord | undefined {
  const file = path.join(root, RECORD_FILE);
  return existsSync(file)
    ? parseTemplateRecord(readFileSync(file, 'utf8'))
    : undefined;
}

/**
 * True for a store that was set up. A missing or broken record counts as the template, where every check is at its
 * strictest.
 */
export const wasSetUp = (record: TemplateRecord | undefined): boolean =>
  record !== undefined && record.setup !== 'none';
