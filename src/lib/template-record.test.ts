import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseTemplateRecord,
  readTemplateRecord,
  RECORD_FILE,
  wasSetUp,
} from './template-record';

const record = (over: Record<string, unknown> = {}) => ({
  repository: 'someone/template',
  version: '1.0.0',
  commit: '',
  setup: 'none',
  savedDataKeys: {
    CART_KEY: 'a-cart',
    ORDERS_KEY: 'a-orders',
    LEGACY_ORDER_KEY: 'a-last-order',
    THEME_KEY: 'a-theme',
  },
  exampleTexts: ['Casa Muestra'],
  ...over,
});

const parse = (over: Record<string, unknown>) =>
  parseTemplateRecord(JSON.stringify(record(over)));

describe('parseTemplateRecord', () => {
  it.each(['none', 'store', 'demo'])('reads a record set up as %s', (setup) => {
    expect(parse({ setup })).toEqual(record({ setup }));
  });

  it.each([
    ['repository', ''],
    ['version', 1],
    ['commit', undefined],
    ['setup', 'Store'],
    ['setup', undefined],
    ['savedDataKeys', null],
    ['savedDataKeys', { CART_KEY: 'a-cart' }],
    ['exampleTexts', 'Casa'],
    ['exampleTexts', ['']],
  ])('refuses a record whose %s is %o', (key, value) => {
    expect(parse({ [key]: value })).toBeUndefined();
  });

  it.each(['', '{', '[]', 'null', '"store"'])('refuses the text %o', (text) => {
    expect(parseTemplateRecord(text)).toBeUndefined();
  });
});

describe('readTemplateRecord', () => {
  it('reads the file of a checkout, and gives nothing with no file', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'record-'));
    try {
      expect(readTemplateRecord(root)).toBeUndefined();
      writeFileSync(path.join(root, RECORD_FILE), JSON.stringify(record()));
      expect(readTemplateRecord(root)).toEqual(record());
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('wasSetUp', () => {
  it.each([
    ['none', false],
    ['store', true],
    ['demo', true],
    ['other', false],
  ])('is %s: %o', (setup, expected) => {
    expect(wasSetUp(parse({ setup }))).toBe(expected);
  });
});
