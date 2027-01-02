/**
 * The rules of the answers `npm run setup` takes (scripts/setup.ts): the ones the content schemas have for the values
 * they hold, and the rules of the names in src/store.config.ts and wrangler.jsonc, which the store tests use too.
 */
import { siteSchema } from './settings/schemas/site';
import { storeSchema } from './settings/schemas/store';
import type { AnswerKey } from './setup-types';

/** A project's name is also the name of a folder and of a package. */
export const PROJECT_NAME_RULE = /^[a-z0-9][a-z0-9-]*$/;

/** The longest name Cloudflare gives a Worker with preview addresses. */
const WORKER_NAME_LENGTH = 63;

/** A GitHub repository: owner/name. */
const REPOSITORY_RULE = /^[A-Za-z0-9-]+\/(?!\.{1,2}$)[A-Za-z0-9_.-]+$/;

/** The start of every SKU: it holds no hyphen, which divides the parts of a SKU (./commerce/sku.ts). */
const SKU_PREFIX_RULE = /^[A-Z0-9]{1,6}$/;

/** True for an https address with nothing after the host, such as https://store.example. */
export function isHttpsOrigin(address: string): boolean {
  return (
    URL.canParse(address) &&
    address.startsWith('https://') &&
    new URL(address).origin === address
  );
}

/** What a schema says against a value, in English; nothing when it takes it. */
function refusal(
  schema: { safeParse(value: unknown): { error?: Error | undefined } },
  value: unknown,
): string | undefined {
  const { error } = schema.safeParse(value) as {
    error?: { issues: { message: string }[] };
  };
  return error?.issues[0]?.message;
}

const matches = (
  rule: RegExp,
  value: string,
  otherwise: string,
): string | undefined => (rule.test(value) ? undefined : otherwise);

const PLAIN_NAME =
  'Use lowercase letters, digits and hyphens, starting with a letter or a digit.';

const RULES: Readonly<
  Record<Exclude<AnswerKey, 'demo'>, (value: string) => string | undefined>
> = {
  name: (value) => refusal(siteSchema('en').shape.name, value),
  project: (value) => matches(PROJECT_NAME_RULE, value, PLAIN_NAME),
  address: (value) =>
    isHttpsOrigin(value)
      ? undefined
      : 'Write the address as https://host, with nothing after the host.',
  worker: (value) =>
    value.length > WORKER_NAME_LENGTH
      ? `Use at most ${WORKER_NAME_LENGTH} characters.`
      : matches(PROJECT_NAME_RULE, value, PLAIN_NAME),
  repository: (value) =>
    matches(REPOSITORY_RULE, value, 'Write the repository as owner/name.'),
  skuPrefix: (value) =>
    matches(
      SKU_PREFIX_RULE,
      value,
      'Use 1 to 6 capital letters or digits, with no hyphen.',
    ),
  orderPrefix: (value) => refusal(storeSchema('en').shape.orderPrefix, value),
  phone: (value) => refusal(storeSchema('en').shape.phone, value),
  city: (value) => refusal(storeSchema('en').shape.city, value),
};

export const ANSWER_KEYS: readonly AnswerKey[] = [
  ...(Object.keys(RULES) as AnswerKey[]),
  'demo',
];

/** Why an answer cannot be used; nothing when it can. */
export function answerProblem(
  key: AnswerKey,
  value: unknown,
): string | undefined {
  if (value === undefined) return 'Missing.';
  if (key === 'demo') {
    return typeof value === 'boolean' ? undefined : 'Write true or false.';
  }
  if (typeof value !== 'string') return 'Write it as a text.';
  // A line break would end the line the value is written on.
  if (value !== value.trim() || /\p{Cc}/u.test(value)) {
    return 'Take out the spaces around it and any line break.';
  }
  return RULES[key](value);
}
