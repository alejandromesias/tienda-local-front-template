import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { themeFontFile } from './theme-fonts';

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  return { ...fs, readFileSync: vi.fn(fs.readFileSync) };
});

describe('themeFontFile', () => {
  it('names the file of each preload token, without the quotes', () => {
    // A made-up theme with a face for headings and another for the body.
    vi.mocked(readFileSync).mockReturnValue(`:root {
  --preload-font-body: "/fonts/body.woff2";
  --preload-font-heading: "/fonts/heading.woff2";
}
`);

    expect(themeFontFile('body')).toBe('/fonts/body.woff2');
    expect(themeFontFile('heading')).toBe('/fonts/heading.woff2');
  });
});
