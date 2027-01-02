import type { APIContext } from 'astro';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getEntry = vi.fn();
vi.mock('astro:content', () => ({ getEntry }));

const { GET } = await import('../../pages/site.webmanifest');

const SITE = { kind: 'site', name: 'Otra Tienda' };
const STORE = {
  kind: 'store',
  city: 'Cuenca, Ecuador',
  countryCode: 'EC',
  businessLine: 'café en grano',
};

const context = {} as unknown as APIContext;

beforeEach(() => {
  getEntry.mockReset();
  getEntry.mockImplementation(async (_collection: string, id: string) => ({
    data: id === 'site' ? SITE : STORE,
  }));
});

describe('site.webmanifest endpoint', () => {
  it('answers 200 with the manifest content type', async () => {
    const res = await GET(context);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe(
      'application/manifest+json; charset=utf-8',
    );
  });

  it('writes a manifest that follows the site and store settings', async () => {
    const manifest = JSON.parse(await (await GET(context)).text());
    expect(manifest.name).toBe('Otra Tienda EC');
    expect(manifest.short_name).toBe('Otra Tienda');
    expect(manifest.description).toBe(
      'Tienda en línea de Otra Tienda EC: café en grano, Cuenca, Ecuador.',
    );
    expect(manifest.icons).toHaveLength(3);
  });
});
