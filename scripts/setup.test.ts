import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { loadRules, type Rules, runSetup, type Setup } from './setup.ts';

// Git and a temporary repository in every test: more than the default limit on a busy machine.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const ANSWERS = {
  name: 'Casa Prueba',
  project: 'casa-prueba',
  address: 'https://casa-prueba.ec',
  worker: 'casa-prueba-web',
  repository: 'someone/casa-prueba',
  skuPrefix: 'CP',
  orderPrefix: 'CAP',
  phone: '593990000000',
  city: 'Loja, Ecuador',
  demo: false,
};

const FILES: Readonly<Record<string, string>> = {
  'template.json': `{
  "repository": "someone/the-template",
  "version": "1.2.0",
  "commit": "",
  "setup": "none",
  "savedDataKeys": {
    "CART_KEY": "old-cart",
    "ORDERS_KEY": "old-orders",
    "LEGACY_ORDER_KEY": "old-last-order",
    "THEME_KEY": "old-theme"
  },
  "exampleTexts": ["Casa Muestra", "de ejemplo"]
}
`,
  'src/store.config.ts': `// The names.

/** The project's name. */
export const PROJECT_NAME = 'old-template';
export const SITE_PLACEHOLDER_URL = 'https://old.example';
export const CART_KEY = 'old-cart';
export const ORDERS_KEY = 'old-orders';
export const LEGACY_ORDER_KEY = 'old-last-order';
export const THEME_KEY = 'old-theme';
export const DEFAULT_CATALOG: string = 'content';
`,
  'package.json': `${JSON.stringify(
    {
      name: 'old-template',
      description: 'A template.',
      repository: {
        type: 'git',
        url: 'git+https://github.com/someone/the-template.git',
      },
      scripts: {},
    },
    null,
    2,
  )}\n`,
  'package-lock.json': `${JSON.stringify(
    { name: 'old-template', packages: { '': { name: 'old-template' } } },
    null,
    2,
  )}\n`,
  'wrangler.jsonc': `// The Worker.
{
  // Must match the dashboard.
  "name": "old-template",
  "assets": { "directory": "./dist" }
}
`,
  'README.md': '# The template\n',
  'layers.json': JSON.stringify({
    layers: {
      core: ['README.md', 'docs/', 'layers.json', 'package.json'],
      theme: [],
      content: ['src/content/'],
      config: ['src/store.config.ts', 'template.json'],
      example: ['examples/'],
    },
    storeWrites: ['README.md', 'package.json'],
    nameAllowed: {},
  }),
  'src/content/settings/site.yaml':
    '# The site.\nkind: "site"\nname: "Casa Muestra" # shown everywhere\ndefaultTitle: "{store}"\n',
  'src/content/settings/store.yaml':
    'kind: "store"\ncity: Quito, Ecuador\nlocality: "Quito"\nphone: "593990000000"\nhours: "9 a 17"\norderPrefix: "EJE"\n',
  'src/content/pages/home.yaml': 'eyebrow: "Tienda de ejemplo"\n',
  'src/data/settings/sku.json': '{\n  "prefix": "EJE",\n  "minDigits": 3\n}\n',
  'src/content/products/bag.md':
    '---\n# EJE-BOL-001 in a comment\nsku: "EJE-BOL-001"\nvariants:\n  - id: "eje-bol-001"\n    sku: EJE-BOL-001-AZU\n  - { id: "eje-2", sku: "EJE-BOL-002" }\n---\n\nsku: EJEX-1\n',
  'examples/other/README.md': 'how',
  'examples/other/src/content/settings/site.yaml': 'name: Other',
};

let rules: Rules;
let root: string;
let printed: string[];
let contentModel: ReturnType<typeof vi.fn<(root: string) => void>>;

const write = (file: string, text: string): void => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};
const read = (file: string): string =>
  readFileSync(path.join(root, file), 'utf8');
const git = (...args: string[]): string =>
  execFileSync(
    'git',
    ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args],
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
const commit = (): void => {
  git('add', '-A');
  git('commit', '--quiet', '--allow-empty', '-m', 'Change');
};

const setupWith = (answers: readonly string[] = []): Setup => {
  const lines = [...answers];
  return {
    root,
    rules,
    ask: async (question) => {
      printed.push(question);
      const line = lines.shift();
      if (line === undefined) throw new Error('no more lines');
      return line;
    },
    print: (text) => {
      printed.push(text);
    },
    contentModel,
  };
};

const answersFile = (answers: unknown): string => {
  write('.git/answers.json', JSON.stringify(answers));
  return '.git/answers.json';
};

const setUp = (over: Record<string, unknown> = {}): Promise<number> =>
  runSetup(
    ['--answers', answersFile({ ...ANSWERS, ...over }), '--yes'],
    setupWith(),
  );

beforeAll(async () => {
  rules = await loadRules();
});

beforeEach(() => {
  // A git hook sets these for the tests it starts, and they would point git at the project's own repository.
  for (const name of Object.keys(process.env)) {
    if (name.startsWith('GIT_')) vi.stubEnv(name, undefined);
  }
  root = mkdtempSync(path.join(tmpdir(), 'setup-test-'));
  printed = [];
  contentModel = vi.fn<(root: string) => void>();
  git('init', '--quiet', '-b', 'main');
  git('config', 'core.autocrlf', 'false');
  for (const [file, text] of Object.entries(FILES)) write(file, text);
  commit();
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
});

describe('the first setup', () => {
  it('writes each name in place, keeping comments, order and quoting', async () => {
    expect(await setUp()).toBe(0);

    expect(read('src/store.config.ts')).toBe(`// The names.

/** The project's name. */
export const PROJECT_NAME = 'casa-prueba';
export const SITE_PLACEHOLDER_URL = 'https://casa-prueba.ec';
export const CART_KEY = 'casa-prueba-cart';
export const ORDERS_KEY = 'casa-prueba-orders';
export const LEGACY_ORDER_KEY = 'casa-prueba-last-order';
export const THEME_KEY = 'casa-prueba-theme';
export const DEFAULT_CATALOG: string = 'content';
`);
    expect(read('wrangler.jsonc')).toBe(
      FILES['wrangler.jsonc']?.replace('"old-template"', '"casa-prueba-web"'),
    );
    expect(read('src/content/settings/site.yaml')).toBe(
      '# The site.\nkind: "site"\nname: "Casa Prueba" # shown everywhere\ndefaultTitle: "{store}"\n',
    );
    expect(read('src/content/settings/store.yaml')).toBe(
      'kind: "store"\ncity: "Loja, Ecuador"\nlocality: "Loja"\nphone: "593990000000"\nhours: "9 a 17"\norderPrefix: "CAP"\n',
    );
    expect(read('src/data/settings/sku.json')).toBe(
      '{\n  "prefix": "CP",\n  "minDigits": 3\n}\n',
    );
    expect(read('src/content/products/bag.md')).toBe(
      '---\n# EJE-BOL-001 in a comment\nsku: "CP-BOL-001"\nvariants:\n  - id: "eje-bol-001"\n    sku: CP-BOL-001-AZU\n  - { id: "eje-2", sku: "CP-BOL-002" }\n---\n\nsku: EJEX-1\n',
    );
    expect(JSON.parse(read('package.json'))).toEqual({
      name: 'casa-prueba',
      description: 'The online store of Casa Prueba in Loja, Ecuador.',
      repository: {
        type: 'git',
        url: 'git+https://github.com/someone/casa-prueba.git',
      },
      scripts: {},
    });
    expect(JSON.parse(read('package-lock.json'))).toEqual({
      name: 'casa-prueba',
      packages: { '': { name: 'casa-prueba' } },
    });
    expect(read('README.md').split('\n').slice(0, 3)).toEqual([
      '# Casa Prueba',
      '',
      'The online store of Casa Prueba in Loja, Ecuador.',
    ]);
    expect(read('template.json')).toBe(
      FILES['template.json']
        ?.replace('"none"', '"store"')
        .replaceAll('"old-', '"casa-prueba-'),
    );
    expect(existsSync(path.join(root, 'examples'))).toBe(false);
    expect(contentModel.mock.calls).toEqual([[root]]);
    expect(printed.join('\n')).toContain(
      '    src/content/pages/home.yaml:1: the example text "de ejemplo"',
    );
  });

  it('warns of the core files that already hold the name, and goes on', async () => {
    write('docs/a.md', 'As casa-prueba does.\n');
    commit();
    expect(await setUp()).toBe(0);
    expect(printed).toContain(
      'Warning: these core files already hold the name, and `npm run check:layers` will refuse them until each is listed under nameAllowed in layers.json with a reason:\n  docs/a.md',
    );
  });

  it('says nothing of a name no core file holds', async () => {
    await setUp();
    expect(printed.join('\n')).not.toContain('Warning:');
  });

  it('records a demo', async () => {
    await setUp({ demo: true });
    expect(JSON.parse(read('template.json')).setup).toBe('demo');
  });

  it.each([
    'https://github.com/someone/the-template.git',
    'git@github.com:Someone/The-Template',
  ])('records the commit of a clone of the template: %s', async (origin) => {
    git('remote', 'add', 'origin', origin);
    const head = git('rev-parse', 'HEAD').trim();
    git('update-ref', 'refs/remotes/origin/main', head);
    await setUp();
    expect(JSON.parse(read('template.json')).commit).toBe(head);
  });

  it('records the commit of a clone at a tag, and not one made after it', async () => {
    git('remote', 'add', 'origin', 'https://github.com/someone/the-template');
    const head = git('rev-parse', 'HEAD').trim();
    git('tag', 'v1.2.0');
    await setUp();
    expect(JSON.parse(read('template.json')).commit).toBe(head);

    git('restore', '.');
    write('notes.md', 'mine');
    commit();
    await setUp();
    expect(JSON.parse(read('template.json')).commit).toBe('');
  });

  it('records no commit of a copy whose origin is another repository', async () => {
    git('remote', 'add', 'origin', 'https://github.com/someone/casa-prueba');
    await setUp();
    expect(JSON.parse(read('template.json')).commit).toBe('');
  });

  it('leaves a file of examples/ that git does not track', async () => {
    write('.gitignore', 'notes.txt\n');
    commit();
    write('examples/notes.txt', 'mine');
    await setUp();
    expect(read('examples/notes.txt')).toBe('mine');
    expect(existsSync(path.join(root, 'examples', 'other'))).toBe(false);
  });
});

describe('a refused setup changes nothing', () => {
  const unchanged = () => {
    expect(git('status', '--porcelain')).toBe('');
    expect(contentModel).not.toHaveBeenCalled();
  };

  it.each([
    [
      { repository: 'Someone/The-Template' },
      "someone/the-template is the template's repository",
    ],
    [{ phone: '0990000000' }, 'phone: '],
    [{ project: 'Casa Prueba' }, 'project: '],
    [{ orderPrefix: 'casa' }, 'orderPrefix: '],
    [{ name: undefined }, 'name: Missing.'],
    [{ extra: 'x' }, 'extra: not an answer the setup takes.'],
  ])('refuses %o', async (over, problem) => {
    expect(await setUp(over)).toBe(1);
    expect(printed.join('\n')).toContain(problem);
    unchanged();
  });

  it.each(['[]', 'null', '{'])(
    'refuses an answers file that holds %s',
    async (text) => {
      write('.git/answers.json', text);
      expect(
        await runSetup(['--answers', '.git/answers.json'], setupWith()),
      ).toBe(1);
      unchanged();
    },
  );

  it.each([['--force'], ['--answers']])(
    'refuses the argument %s',
    async (argument) => {
      expect(await runSetup([argument], setupWith())).toBe(1);
      expect(printed[0]).toContain('Usage: npm run setup');
      unchanged();
    },
  );

  it.each(['README.md', 'new-file.txt'])(
    'refuses a working tree with a change in %s',
    async (file) => {
      write(file, 'changed');
      expect(await setUp()).toBe(1);
      expect(printed).toEqual([
        expect.stringContaining('The working tree has changes.'),
      ]);
      expect(read(file)).toBe('changed');
      expect(read('src/store.config.ts')).toBe(FILES['src/store.config.ts']);
    },
  );

  it('refuses a broken record', async () => {
    write('template.json', '{');
    commit();
    expect(await setUp()).toBe(1);
    unchanged();
  });

  it.each([
    'name: >-\n  Casa\n  Muestra\n',
    'name: Casa\n  Muestra\n',
    '"name": "Casa Muestra"\n',
  ])('names a value it cannot write in place: %j', async (text) => {
    write('src/content/settings/site.yaml', text);
    commit();
    expect(await setUp()).toBe(2);
    expect(printed.at(-1)).toBe(
      'setup: src/content/settings/site.yaml: "name" was not found. Change it by hand.',
    );
    unchanged();
  });

  it('writes nothing when the question is answered with no', async () => {
    const file = answersFile(ANSWERS);
    expect(await runSetup(['--answers', file], setupWith(['n']))).toBe(1);
    expect(printed.at(-1)).toBe('Nothing was changed.');
    unchanged();
  });

  it('says how to undo a setup that stops half way', async () => {
    contentModel.mockImplementation(() => {
      throw new Error('no esbuild');
    });
    expect(await setUp()).toBe(2);
    expect(printed.at(-1)).toBe(
      'setup: The setup stopped half way: no esbuild\nUndo what it wrote with: git restore .',
    );
    git('restore', '.');
    expect(git('status', '--porcelain')).toBe('');
  });
});

describe('a later setup', () => {
  beforeEach(async () => {
    await setUp();
    commit();
    printed = [];
    contentModel.mockClear();
  });

  it('changes nothing with the same answers', async () => {
    expect(await setUp()).toBe(0);
    expect(printed).toEqual([
      'Nothing to change: the store already holds these answers.',
    ]);
    expect(git('status', '--porcelain')).toBe('');
    expect(contentModel).not.toHaveBeenCalled();
  });

  it('keeps the saved-data keys when the project name changes', async () => {
    expect(await setUp({ project: 'otra-casa', demo: true })).toBe(0);
    const config = read('src/store.config.ts');
    expect(config).toContain("PROJECT_NAME = 'otra-casa';");
    expect(config).toContain("CART_KEY = 'casa-prueba-cart';");
    const record = JSON.parse(read('template.json'));
    expect(record.savedDataKeys.CART_KEY).toBe('casa-prueba-cart');
    expect(record.setup).toBe('demo');
    expect(record.commit).toBe('');
  });

  it('refuses another SKU prefix', async () => {
    expect(await setUp({ skuPrefix: 'OT' })).toBe(1);
    expect(printed).toEqual([
      'setup: The SKU prefix of a store that was set up stays "CP": the orders name the SKUs.',
    ]);
    expect(git('status', '--porcelain')).toBe('');
  });

  it('follows a new name and city, and keeps what a person has written since', async () => {
    write('README.md', `${read('README.md')}\nOur notes.\n`);
    write(
      'src/content/settings/store.yaml',
      read('src/content/settings/store.yaml').replace(
        'locality: "Loja"',
        'locality: "Centro"',
      ),
    );
    const manifest = JSON.parse(read('package.json'));
    manifest.description = 'Ours.';
    write('package.json', `${JSON.stringify(manifest, null, 2)}\n`);
    commit();

    expect(await setUp({ name: 'Casa Nueva' })).toBe(0);

    expect(read('README.md')).toContain(
      '# Casa Nueva\n\nThe online store of Casa Nueva in Loja, Ecuador.\n',
    );
    expect(read('README.md')).toContain('Our notes.');
    expect(JSON.parse(read('package.json')).description).toBe('Ours.');
    expect(read('src/content/settings/store.yaml')).toContain(
      'locality: "Centro"',
    );
  });

  it('offers the values of the store when asking, and takes new ones', async () => {
    // One line for each question, in order; an empty one keeps the value. The bad phone is asked again.
    const phone = ['59399', '0000001'].join('');
    const lines = ['', '', '', '', '', '', '', '099', phone, '', '', 'y'];
    const code = await runSetup([], setupWith(lines));
    expect(code).toBe(0);
    expect(printed).toContain("The store's name [Casa Prueba]: ");
    expect(read('src/content/settings/store.yaml')).toContain(
      `phone: "${phone}"`,
    );
  });

  it('takes the order prefix out with a hyphen', async () => {
    const lines = ['', '', '', '', '', '', '-', '', '', '', 'y'];
    expect(await runSetup([], setupWith(lines))).toBe(0);
    expect(read('src/content/settings/store.yaml')).toContain(
      'orderPrefix: ""',
    );
  });

  it('stops when there is no answer to read', async () => {
    expect(await runSetup([], setupWith([]))).toBe(2);
    expect(git('status', '--porcelain')).toBe('');
  });
});

describe('the questions of a first setup', () => {
  it('offers no value of the example, and reads y or n', async () => {
    const lines = Object.values({ ...ANSWERS, demo: 'Y' }).map(String);
    expect(await runSetup(['--yes'], setupWith(lines))).toBe(0);
    expect(printed[0]).toBe("The store's name: ");
    expect(JSON.parse(read('template.json')).setup).toBe('demo');
  });
});

describe('loadRules', () => {
  it('gives the checks of the schemas, bundled for plain Node', () => {
    expect(rules.answerProblem('phone', '0990000000')).toEqual(
      expect.any(String),
    );
    expect(rules.answerProblem('phone', '593990000000')).toBeUndefined();
    expect(rules.ANSWER_KEYS).toEqual(Object.keys(ANSWERS));
  });
});
