// Makes a copy of the template a store: asks for its names (or reads them from a JSON file), checks them, says what it
// will change, and writes them into the files that hold them. It changes as few files of the core as it can, since
// each one may conflict when the store takes an update of the template. It refuses a working tree with changes, so
// `git diff` shows its work and `git restore .` undoes it. Run again, it changes only what the answers changed.
// docs/store-and-core.md explains it.
//
// Usage: npm run setup [-- --answers <file.json>] [-- --yes]
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { contentLeftovers } from '../src/integrations/example-data.ts';
import type { AnswerKey, SetupAnswers } from '../src/lib/setup-types.ts';
import {
  RECORD_FILE,
  readTemplateRecord,
  SAVED_KEY_NAMES,
  type SavedKeyName,
  type TemplateRecord,
} from '../src/lib/template-record.ts';
import {
  constantText,
  jsonText,
  setConstantText,
  setJsonText,
  setSkuPrefix,
  setYamlText,
  yamlText,
} from './lib/setup-edits.ts';
import { coreFilesNaming } from './check-layers.ts';
import { githubName, originName, sameRepository } from './lib/repository.ts';

/** The checks of the answers (src/lib/setup-answers.ts), which the schemas hold. */
export interface Rules {
  readonly ANSWER_KEYS: readonly AnswerKey[];
  answerProblem(key: AnswerKey, value: unknown): string | undefined;
}

export interface Setup {
  readonly root: string;
  readonly rules: Rules;
  /** Asks a question and gives the line typed. */
  ask(question: string): Promise<string>;
  print(text: string): void;
  /** Writes the tables of docs/content-model.md, which show the SKU format. */
  contentModel(root: string): void;
}

const CONFIG = 'src/store.config.ts';
const SITE = 'src/content/settings/site.yaml';
const STORE = 'src/content/settings/store.yaml';
const SKU = 'src/data/settings/sku.json';
const PRODUCTS = 'src/content/products';
const CONTENT_MODEL = 'docs/content-model.md';

/** What each saved-data key ends in, after the project's name. */
const KEY_ENDINGS: Readonly<Record<SavedKeyName, string>> = {
  CART_KEY: 'cart',
  ORDERS_KEY: 'orders',
  LEGACY_ORDER_KEY: 'last-order',
  THEME_KEY: 'theme',
};

const QUESTIONS: Readonly<Record<AnswerKey, string>> = {
  name: "The store's name",
  project: 'Project name (lowercase letters, digits and hyphens)',
  address: 'Public address (https://host)',
  worker: "Name of the Cloudflare Worker (it must match the dashboard's)",
  repository: 'GitHub repository (owner/name)',
  skuPrefix: 'SKU prefix (1 to 6 capitals or digits)',
  orderPrefix: 'Order code prefix (1 to 6 capitals or digits, or - for none)',
  phone: "The store's phone (digits only, country code first)",
  city: 'City line (for example: Cuenca, Ecuador)',
  demo: 'Is it a demo store, which may keep example data (y/n)',
};

class Refusal extends Error {}

interface Change {
  readonly file: string;
  readonly notes: readonly string[];
  readonly next: string;
}

interface Plan {
  readonly changes: readonly Change[];
  /** The example's files, deleted by the first setup. */
  readonly remove: readonly string[];
  readonly contentModel: boolean;
  /** The core files that already hold the new name, which the layer check will refuse. */
  readonly named: readonly string[];
}

const git = (root: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

const reader =
  (root: string) =>
  (file: string): string =>
    readFileSync(path.join(root, file), 'utf8');

const asJson = (value: unknown): string =>
  `${JSON.stringify(value, null, 2)}\n`;

const describeStore = (name: string, city: string): string =>
  `The online store of ${name} in ${city}.`;

function storeReadme(name: string, description: string): string {
  return `# ${name}

${description}

It is a static site made from a store template: visitors fill a cart and send the order by WhatsApp.

## Commands

Node 26 (\`.node-version\`) and git are needed. Run \`npm install\` first.

| Command | What it does |
| --- | --- |
| \`npm run dev\` | The site on your machine, at \`http://localhost:4321/\` |
| \`npm run build\` | Static build into \`dist/\` |
| \`npm run preview\` | Serves \`dist/\` after a build |
| \`npm run check\` | The quality gates |
| \`npm run setup\` | Changes the store's names, phone and city |

## Docs

- [docs/README.md](docs/README.md): the index
- [docs/store-and-core.md](docs/store-and-core.md): the store's files and the core
- [docs/publishing.md](docs/publishing.md): the CMS and Cloudflare
- [docs/content-model.md](docs/content-model.md): every editable field
- [docs/theming.md](docs/theming.md): the look
- [docs/features.md](docs/features.md): how the features work
- [docs/development.md](docs/development.md): rules, checks, worktrees

## License

See [LICENSE](LICENSE).
`;
}

/** The commit of the checkout, when the template itself has it (a branch or tag of it holds it); empty otherwise. */
function templateCommit(root: string, repository: string): string {
  if (!sameRepository(originName(root), repository)) return '';
  const holders = git(
    root,
    'for-each-ref',
    '--contains=HEAD',
    'refs/remotes/origin',
    'refs/tags',
  );
  return holders === '' ? '' : git(root, 'rev-parse', 'HEAD').trim();
}

const packageRepository = (root: string): string => {
  const { repository } = JSON.parse(reader(root)('package.json')) as {
    repository?: { url?: string };
  };
  return githubName(repository?.url ?? '');
};

/** The answers the files hold now: what a store that was set up is offered again. */
function currentAnswers(root: string, record: TemplateRecord): SetupAnswers {
  const read = reader(root);
  const config = read(CONFIG);
  const store = read(STORE);
  return {
    name: yamlText(read(SITE), 'name'),
    project: constantText(config, 'PROJECT_NAME', CONFIG),
    address: constantText(config, 'SITE_PLACEHOLDER_URL', CONFIG),
    worker: jsonText(read('wrangler.jsonc'), 'name', 'wrangler.jsonc'),
    repository: packageRepository(root),
    skuPrefix: jsonText(read(SKU), 'prefix', SKU),
    orderPrefix: yamlText(store, 'orderPrefix'),
    phone: yamlText(store, 'phone'),
    city: yamlText(store, 'city'),
    demo: record.setup === 'demo',
  };
}

/** What to change so that the files hold the answers. Throws a Refusal for what may not change any more. */
export function planSetup(
  root: string,
  record: TemplateRecord,
  answers: SetupAnswers,
): Plan {
  const read = reader(root);
  const first = record.setup === 'none';
  const old = currentAnswers(root, record);
  if (!first && answers.skuPrefix !== old.skuPrefix) {
    throw new Refusal(
      `The SKU prefix of a store that was set up stays "${old.skuPrefix}": the orders name the SKUs.`,
    );
  }

  if (sameRepository(answers.repository, record.repository)) {
    throw new Refusal(
      `${record.repository} is the template's repository: give the store's own.`,
    );
  }

  const changes: Change[] = [];
  const edit = (
    file: string,
    write: (text: string, note: (line: string) => void) => string,
  ): void => {
    const text = read(file);
    const notes: string[] = [];
    const next = write(text, (line) => notes.push(line));
    if (next !== text) changes.push({ file, notes, next });
  };
  /** One value set by `set`, with its note when that changes the text. */
  const value = (
    file: string,
    values: readonly (readonly [key: string, value: string])[],
    set: (text: string, key: string, value: string, file: string) => string,
  ): void => {
    edit(file, (text, note) =>
      values.reduce((before, [key, wanted]) => {
        const after = set(before, key, wanted, file);
        if (after !== before) note(`${key}: ${JSON.stringify(wanted)}`);
        return after;
      }, text),
    );
  };

  const savedKeys: (readonly [SavedKeyName, string])[] = first
    ? SAVED_KEY_NAMES.map((name) => [
        name,
        `${answers.project}-${KEY_ENDINGS[name]}`,
      ])
    : [];
  value(
    CONFIG,
    [
      ['PROJECT_NAME', answers.project],
      ['SITE_PLACEHOLDER_URL', answers.address],
      ...savedKeys,
    ],
    setConstantText,
  );

  // A description a person has written since the setup stays.
  const oldDescription = describeStore(old.name, old.city);
  const description = describeStore(answers.name, answers.city);
  edit('package.json', (text, note) => {
    const json = JSON.parse(text) as {
      name: string;
      description: string;
      repository: { type: string; url: string };
    };
    const url = `git+https://github.com/${answers.repository}.git`;
    if (json.name !== answers.project) {
      json.name = answers.project;
      note(`name: "${answers.project}"`);
    }
    if (
      (first || json.description === oldDescription) &&
      json.description !== description
    ) {
      json.description = description;
      note(`description: "${description}"`);
    }
    if (json.repository.url !== url) {
      json.repository.url = url;
      note(`repository: "${url}"`);
    }
    return asJson(json);
  });
  edit('package-lock.json', (text, note) => {
    const json = JSON.parse(text) as {
      name: string;
      packages: Record<string, { name?: string }>;
    };
    const manifest = json.packages[''];
    if (json.name === answers.project && manifest?.name === answers.project) {
      return text;
    }
    json.name = answers.project;
    if (manifest) manifest.name = answers.project;
    note(`name: "${answers.project}"`);
    return asJson(json);
  });
  value('wrangler.jsonc', [['name', answers.worker]], setJsonText);

  edit('README.md', (text, note) => {
    // The first setup writes the store's own; later ones only follow the name and the city in it.
    const next = first
      ? storeReadme(answers.name, description)
      : text
          .split('\n')
          .map((line) => {
            if (line === `# ${old.name}`) return `# ${answers.name}`;
            return line === oldDescription ? description : line;
          })
          .join('\n');
    if (next !== text) {
      note(first ? "written anew, as the store's own" : 'name and city');
    }
    return next;
  });

  value(SITE, [['name', answers.name]], setYamlText);
  const locality = answers.city.split(',', 1)[0]?.trim() ?? '';
  value(
    STORE,
    [
      ['city', answers.city],
      ...(first || answers.city !== old.city
        ? [['locality', locality] as const]
        : []),
      ['phone', answers.phone],
      ['orderPrefix', answers.orderPrefix],
    ],
    setYamlText,
  );

  const newPrefix = answers.skuPrefix !== old.skuPrefix;
  if (newPrefix) {
    value(SKU, [['prefix', answers.skuPrefix]], setJsonText);
    const products = existsSync(path.join(root, PRODUCTS))
      ? readdirSync(path.join(root, PRODUCTS))
      : [];
    for (const file of products.filter((name) => name.endsWith('.md'))) {
      edit(`${PRODUCTS}/${file}`, (text, note) => {
        const next = setSkuPrefix(text, old.skuPrefix, answers.skuPrefix);
        if (next !== text)
          note(`SKUs: ${old.skuPrefix}- → ${answers.skuPrefix}-`);
        return next;
      });
    }
  }

  const commit = first ? templateCommit(root, record.repository) : '';
  value(
    RECORD_FILE,
    [
      ['setup', answers.demo ? 'demo' : 'store'],
      ...(commit ? [['commit', commit] as const] : []),
      ...savedKeys,
    ],
    setJsonText,
  );

  return {
    changes,
    // Tracked files only, so that git can bring every one back.
    remove: first
      ? git(root, 'ls-files', '-z', '--', 'examples')
          .split('\0')
          .filter((file) => file !== '')
      : [],
    contentModel: newPrefix,
    named: coreFilesNaming(root, answers.name),
  };
}

/** Deletes the folders that a deleted file leaves empty, up to the root of the checkout. */
function removeEmptyFolders(root: string, files: readonly string[]): void {
  const folders = new Set<string>();
  for (const file of files) {
    for (
      let folder = path.posix.dirname(file);
      folder !== '.';
      folder = path.posix.dirname(folder)
    ) {
      folders.add(folder);
    }
  }
  // The deepest first, so that a folder is empty when its turn comes.
  for (const folder of [...folders].toSorted().reverse()) {
    const full = path.join(root, folder);
    if (existsSync(full) && readdirSync(full).length === 0) rmdirSync(full);
  }
}

function applyPlan(setup: Setup, plan: Plan): void {
  for (const { file, next } of plan.changes) {
    writeFileSync(path.join(setup.root, file), next);
  }
  for (const file of plan.remove) {
    rmSync(path.join(setup.root, file), { force: true });
  }
  removeEmptyFolders(setup.root, plan.remove);
  if (plan.contentModel) setup.contentModel(setup.root);
}

function showPlan(setup: Setup, plan: Plan): void {
  setup.print('This will change:');
  for (const { file, notes } of plan.changes) {
    setup.print(`  ${file}`);
    for (const note of notes) setup.print(`    ${note}`);
  }
  if (plan.contentModel) {
    setup.print(
      `  ${CONTENT_MODEL}\n    its tables, written again (npm run content-model)`,
    );
  }
  if (plan.remove.length > 0) {
    setup.print(`  examples/\n    deleted (${plan.remove.length} files)`);
  }
  if (plan.named.length > 0) {
    setup.print(
      [
        'Warning: these core files already hold the name, and `npm run check:layers` will refuse them until each is listed under nameAllowed in layers.json with a reason:',
        ...plan.named.map((file) => `  ${file}`),
      ].join('\n'),
    );
  }
}

/** The list that ends a setup: what no answer can fill in. */
function leftByHand(setup: Setup, answers: SetupAnswers): string {
  const record = readTemplateRecord(setup.root);
  const examples = record ? contentLeftovers(setup.root, record) : [];
  return [
    '\nLeft to do by hand (docs/store-and-core.md):',
    '- Texts and pictures: src/content/ and src/assets/.',
    ...(examples.length > 0
      ? ["  Still the example's:", ...examples.map((place) => `    ${place}`)]
      : []),
    '- Logo and icons: src/assets/site/logo.png and the icons in public/.',
    '- Theme: src/theme/ (docs/theming.md).',
    `- Git: point \`origin\` at ${answers.repository} before the first push.`,
    '- Address, opening hours, accounts and map: src/content/settings/store.yaml.',
    '- CMS: connect AnangkeCMS to the repository (docs/publishing.md).',
    `- Cloudflare: a Worker named ${answers.worker}, connected to ${answers.repository}, with the build variables SITE_URL and TEST_WHATSAPP_PHONE (docs/publishing.md).`,
    '- LICENSE: it still names the owner of the template.',
    '- GitHub: the required checks of the main branch (docs/development/ci-pipeline.md).',
  ].join('\n');
}

/** The answers of a file, every one checked. */
function fileAnswers(setup: Setup, file: string): SetupAnswers {
  let read: unknown;
  try {
    read = JSON.parse(readFileSync(path.resolve(setup.root, file), 'utf8'));
  } catch (error) {
    throw new Refusal(
      `The answers file cannot be read: ${(error as Error).message}`,
    );
  }
  if (typeof read !== 'object' || read === null || Array.isArray(read)) {
    throw new Refusal('The answers file must hold one JSON object.');
  }
  const answers = read as Record<string, unknown>;
  const { ANSWER_KEYS, answerProblem } = setup.rules;
  const problems = [
    ...Object.keys(answers)
      .filter((key) => !ANSWER_KEYS.includes(key as AnswerKey))
      .map((key) => `${key}: not an answer the setup takes.`),
    ...ANSWER_KEYS.flatMap((key) => {
      const problem = answerProblem(key, answers[key]);
      return problem ? [`${key}: ${problem}`] : [];
    }),
  ];
  if (problems.length > 0) {
    throw new Refusal(`The answers cannot be used:\n${problems.join('\n')}`);
  }
  return answers as unknown as SetupAnswers;
}

/** Asks each question until its answer is good. A store that was set up keeps its value with an empty line. */
async function askAnswers(
  setup: Setup,
  current: SetupAnswers | undefined,
): Promise<SetupAnswers> {
  const answers: Record<string, unknown> = {};
  for (const key of setup.rules.ANSWER_KEYS) {
    const kept = current?.[key];
    const shown = typeof kept === 'boolean' ? (kept ? 'y' : 'n') : (kept ?? '');
    const question = `${QUESTIONS[key]}${shown ? ` [${shown}]` : ''}: `;
    for (;;) {
      const typed = (await setup.ask(question)).trim();
      let value: unknown = typed === '' ? (kept ?? '') : typed;
      // An empty line keeps the value, so no prefix needs a sign of its own.
      if (key === 'orderPrefix' && typed === '-') value = '';
      if (key === 'demo' && typeof value === 'string') {
        value = { y: true, n: false }[value.toLowerCase()] ?? value;
      }
      const problem = setup.rules.answerProblem(key, value);
      if (!problem) {
        answers[key] = value;
        break;
      }
      setup.print(problem);
    }
  }
  return answers as unknown as SetupAnswers;
}

const USAGE = 'Usage: npm run setup [-- --answers <file.json>] [-- --yes]';

function parseArguments(argv: readonly string[]): {
  file?: string;
  yes: boolean;
} {
  let file: string | undefined;
  let yes = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--yes') yes = true;
    else if (argv[i] === '--answers' && argv[i + 1] !== undefined) {
      i += 1;
      file = argv[i];
    } else throw new Refusal(USAGE);
  }
  return { yes, ...(file === undefined ? {} : { file }) };
}

async function run(argv: readonly string[], setup: Setup): Promise<number> {
  const { file, yes } = parseArguments(argv);
  if (git(setup.root, 'status', '--porcelain') !== '') {
    throw new Refusal(
      'The working tree has changes. Commit or remove them first, so that the setup can be seen and undone with git. Keep the answers file outside the checkout.',
    );
  }
  const record = readTemplateRecord(setup.root);
  if (!record) {
    throw new Refusal(
      `${RECORD_FILE} is missing or broken: restore it from git.`,
    );
  }
  const answers =
    file === undefined
      ? await askAnswers(
          setup,
          record.setup === 'none'
            ? undefined
            : currentAnswers(setup.root, record),
        )
      : fileAnswers(setup, file);
  const plan = planSetup(setup.root, record, answers);
  if (plan.changes.length === 0 && plan.remove.length === 0) {
    setup.print('Nothing to change: the store already holds these answers.');
    return 0;
  }
  showPlan(setup, plan);
  if (!yes && (await setup.ask('Write these changes (y/n): ')).trim() !== 'y') {
    setup.print('Nothing was changed.');
    return 1;
  }
  try {
    applyPlan(setup, plan);
  } catch (error) {
    throw new Error(
      `The setup stopped half way: ${(error as Error).message}\nUndo what it wrote with: git restore .`,
    );
  }
  setup.print('Done. `git diff` shows the changes.');
  setup.print(leftByHand(setup, answers));
  return 0;
}

/** Runs the setup and gives the exit code; every failure is printed. */
export async function runSetup(
  argv: readonly string[],
  setup: Setup,
): Promise<number> {
  try {
    return await run(argv, setup);
  } catch (error) {
    setup.print(`setup: ${(error as Error).message}`);
    return error instanceof Refusal ? 1 : 2;
  }
}

/**
 * Loads the answer rules. The schemas import files with no extensions, which Node cannot load, so esbuild bundles
 * them into a temporary file first (as scripts/content-model.ts does).
 */
export async function loadRules(): Promise<Rules> {
  const { build } = await import('esbuild');
  const dir = mkdtempSync(path.join(tmpdir(), 'setup-'));
  try {
    const outfile = path.join(dir, 'rules.mjs');
    await build({
      entryPoints: [
        path.join(import.meta.dirname, '..', 'src', 'lib', 'setup-answers.ts'),
      ],
      bundle: true,
      format: 'esm',
      platform: 'node',
      outfile,
      logLevel: 'silent',
    });
    return (await import(pathToFileURL(outfile).href)) as Rules;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const writeContentModel = (root: string): void => {
  execFileSync(
    process.execPath,
    [path.join(root, 'scripts', 'content-model.ts')],
    { cwd: root, stdio: 'inherit' },
  );
};

async function main(argv: readonly string[]): Promise<number> {
  const lines = createInterface({ input: process.stdin });
  // Read line by line, so that answers piped in are not lost between two questions.
  const typed = lines[Symbol.asyncIterator]();
  try {
    return await runSetup(argv, {
      root: path.normalize(git('.', 'rev-parse', '--show-toplevel').trim()),
      rules: await loadRules(),
      async ask(question) {
        process.stdout.write(question);
        const line = await typed.next();
        if (line.done) {
          throw new Refusal(
            'No answer to read. Pass the answers with --answers <file>, and --yes to write them.',
          );
        }
        return line.value;
      },
      print: (text) => console.log(text),
      contentModel: writeContentModel,
    });
  } finally {
    lines.close();
  }
}

// The real path: through a link the two would differ, and the script would end without doing anything.
if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(`setup: ${(error as Error).message}`);
    process.exitCode = 2;
  }
}
