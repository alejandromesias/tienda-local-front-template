import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DARK_LOGO } from './logo';

describe('DARK_LOGO', () => {
  it("is the store's dark logo when it has the file, else empty", () => {
    const file = fileURLToPath(
      new URL('../../assets/site/logo-dark.png', import.meta.url),
    );
    if (existsSync(file)) expect(DARK_LOGO?.src).toContain('logo-dark');
    else expect(DARK_LOGO).toBeUndefined();
  });
});
