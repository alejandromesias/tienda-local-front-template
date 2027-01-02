// The web manifest of the store in place, from its own settings files.
import { readFileSync } from 'node:fs';
import type { APIContext } from 'astro';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it, vi } from 'vitest';

const getEntry = vi.fn();
vi.mock('astro:content', () => ({ getEntry }));

const { GET } = await import('../../pages/site.webmanifest');

const read = (id: string) =>
  load(readFileSync(`src/content/settings/${id}.yaml`, 'utf8')) as {
    name: string;
    city: string;
    countryCode: string;
  };

describe('site.webmanifest of the store', () => {
  it('is written from its settings', async () => {
    getEntry.mockImplementation(async (_collection: string, id: string) => ({
      data: read(id),
    }));

    const response = await GET({} as unknown as APIContext);
    const manifest = JSON.parse(await response.text());

    expect(manifest.name).toBe(
      `${read('site').name} ${read('store').countryCode}`,
    );
    expect(manifest.description).toContain(read('store').city);
    expect([...manifest.short_name].length).toBeLessThanOrEqual(12);
  });
});
