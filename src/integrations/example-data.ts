/**
 * Stops the production build of a store that would publish the example's data: the fake phone, a placeholder .example
 * address or a text of the example store. template.json says which texts those are, and whether this is a store that was set up
 * (docs/store-and-core.md). Every other build warns, as a demo store's does: one by hand, one in CI, a preview and the
 * CMS's own, so that the example data can still be replaced there. The template itself builds with no word.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { isProductionBuild } from '../lib/seo/preview.ts';
import { FAKE_WHATSAPP_PHONE } from '../lib/settings/whatsapp-phone.ts';
import {
  RECORD_FILE,
  readTemplateRecord,
  type TemplateRecord,
} from '../lib/template-record.ts';
import { PHONE_CODE, PHONE_TRUNK } from '../store.config.ts';

const TEXT_FILE = /\.(?:json|md|mdx|ya?ml)$/i;

/** A name that ends in .example, such as a host or the host of an email address; example.com is not one. */
const EXAMPLE_ADDRESS =
  /(?<![a-z0-9.-])[a-z0-9.-]*[a-z0-9-]\.example(?![a-z0-9-]|\.[a-z0-9])/gi;

/** The fake number, as it is stored and as it is written in the country. */
const FAKE_NUMBERS = [
  FAKE_WHATSAPP_PHONE,
  `${PHONE_TRUNK}${FAKE_WHATSAPP_PHONE.slice(PHONE_CODE.length)}`,
];

/** A text as whole words, in any case, with any space or Markdown emphasis between them. */
function wording(text: string): RegExp {
  const words = text
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&'));
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${words.join('[\\s*_]+')}(?![\\p{L}\\p{N}])`,
    'giu',
  );
}

const lineOf = (text: string, index: number): number =>
  text.slice(0, index).split('\n').length;

/** What of the example one file's text holds, one entry for each place. */
function inText(
  file: string,
  text: string,
  exampleTexts: readonly string[],
): string[] {
  const found: string[] = [];
  // Digits divided by a space, a dot or a hyphen are still one number. The lines stay as they are.
  const joined = text.replace(/(?<=\d)[ .-](?=\d)/g, '');
  joined.split('\n').forEach((line, index) => {
    if (FAKE_NUMBERS.some((number) => line.includes(number))) {
      found.push(`${file}:${index + 1}: the fake phone number`);
    }
  });
  for (const match of text.matchAll(EXAMPLE_ADDRESS)) {
    found.push(
      `${file}:${lineOf(text, match.index)}: the placeholder address ${match[0]}`,
    );
  }
  for (const example of exampleTexts) {
    for (const match of text.matchAll(wording(example))) {
      found.push(
        `${file}:${lineOf(text, match.index)}: the example text "${example}"`,
      );
    }
  }
  return [...new Set(found)];
}

/** Every place of src/content/ below `root` that still holds the example's data. */
export function contentLeftovers(
  root: string,
  record: Pick<TemplateRecord, 'exampleTexts'>,
): string[] {
  const content = path.join(root, 'src', 'content');
  if (!existsSync(content)) return [];
  return readdirSync(content, { recursive: true, encoding: 'utf8' })
    .filter((file) => TEXT_FILE.test(file))
    .toSorted()
    .flatMap((file) =>
      inText(
        `src/content/${file.replaceAll('\\', '/')}`,
        readFileSync(path.join(content, file), 'utf8'),
        record.exampleTexts,
      ),
    );
}

/** The public address, when it is still a placeholder. */
function addressLeftover(site: string | undefined): string[] {
  return site &&
    URL.canParse(site) &&
    new URL(site).hostname.endsWith('.example')
    ? [
        `${site}: a placeholder .example address (SITE_URL, or SITE_PLACEHOLDER_URL in src/store.config.ts)`,
      ]
    : [];
}

/**
 * The integration astro.config.mjs adds. It looks when a build starts, not when the config is read: other tools load
 * the config as for a build (Knip does, through the Vitest config), and must not stop there.
 */
export function exampleDataIntegration(
  env?: Parameters<typeof isProductionBuild>[0],
): AstroIntegration {
  let root = '';
  let site: string | undefined;
  return {
    name: 'example-data',
    hooks: {
      'astro:config:done': ({ config }) => {
        root = fileURLToPath(config.root);
        site = config.site;
      },
      'astro:build:start': ({ logger }) => {
        /** Stops a production build with the message; any other build warns. */
        const refuse = (message: string): void => {
          if (isProductionBuild(env)) throw new Error(message);
          logger.warn(message);
        };
        const record = readTemplateRecord(root);
        if (!record) {
          if (existsSync(path.join(root, RECORD_FILE))) {
            refuse(
              `${RECORD_FILE} cannot be read: restore it from git (docs/store-and-core.md).`,
            );
          }
          return;
        }
        if (record.setup === 'none') return;
        const leftovers = [
          ...addressLeftover(site),
          ...contentLeftovers(root, record),
        ];
        if (leftovers.length === 0) return;
        const message = `This store still holds example data:\n${leftovers.map((leftover) => `- ${leftover}`).join('\n')}\nReplace each one. An example text that is the store's own words comes out of exampleTexts in ${RECORD_FILE}.`;
        // A demo store shows the example on purpose.
        if (record.setup === 'demo') logger.warn(message);
        else refuse(message);
      },
    },
  };
}
