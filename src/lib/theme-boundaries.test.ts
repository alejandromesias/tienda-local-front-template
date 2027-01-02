import {
  existsSync,
  globSync,
  readdirSync,
  readFileSync,
  statSync,
} from 'node:fs';
import { builtinModules, createRequire } from 'node:module';
import { extname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The module boundaries of src/, on what dependency-cruiser does not read: the imports of every .astro and
 * .css file, and the ones no module graph shows (import.meta.glob, a path built at run time). The rules are
 * the ones of its config.
 */
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

type Patterns = string | string[];
interface Rule {
  name: string;
  severity: string;
  from: { path?: Patterns; pathNot?: Patterns; orphan?: boolean };
  to: {
    path?: Patterns;
    pathNot?: Patterns;
    dependencyTypesNot?: string[];
    circular?: boolean;
    couldNotResolve?: boolean;
  };
}
/** One import as written: a path, a glob pattern, or nothing when the path is only known as the code runs. */
interface Import {
  specifier?: string;
  typeOnly: boolean;
  glob?: string[];
  /** Written in a stylesheet, which names a file beside it with or without "./". */
  css?: true;
}
/** One imported file, by its path from the project root; a package keeps its name. */
interface Edge {
  to: string;
  typeOnly: boolean;
  unresolved?: boolean;
}

const require = createRequire(import.meta.url);
const CONFIG =
  require('../../tooling/dependency-cruiser/dependency-cruiser.cjs') as {
    forbidden: Rule[];
  };
// The rules that warn only are left out: the one such rule finds unused files, which Knip gates.
const RULES = CONFIG.forbidden.filter((rule) => rule.severity === 'error');

// The parsers Astro itself builds with, taken from where Astro finds them.
const fromAstro = createRequire(require.resolve('astro/package.json'));
const astroParser = fromAstro('@astrojs/compiler-rs') as {
  parse(text: string): { ast: unknown; diagnostics: unknown[] };
};
const scriptParser = fromAstro('vite') as {
  parseSync(
    file: string,
    text: string,
  ): { program: unknown; errors: unknown[] };
};

type Node = Record<string, unknown> & { type?: string };

const textOf = (node: Node | undefined): string | undefined => {
  if (typeof node?.value === 'string') return node.value;
  const quasis = node?.quasis as { value: { cooked: string } }[] | undefined;
  return quasis?.length === 1 ? quasis[0]?.value.cooked : undefined;
};

/** import(): the path, or for one built from a template, the pattern of the files it can reach as well. */
function dynamicImport(source: Node): Import[] {
  const specifier = textOf(source);
  if (specifier !== undefined) return [{ specifier, typeOnly: false }];
  const quasis = source.quasis as { value: { cooked: string } }[] | undefined;
  const pattern = quasis?.map((quasi) => quasi.value.cooked).join('*');
  const unread = { typeOnly: false };
  return pattern?.startsWith('.') || pattern?.startsWith('/')
    ? [unread, { glob: [pattern], typeOnly: false }]
    : [unread];
}

/** import.meta.glob(): its patterns, unless they or the folder they start from cannot be read. */
function globImport([patterns, options]: Node[]): Import {
  const list = (
    patterns?.type === 'ArrayExpression' ? patterns.elements : [patterns]
  ) as Node[];
  const glob = list.map(textOf);
  const movesBase =
    options !== undefined &&
    (options.type !== 'ObjectExpression' ||
      (options.properties as { key?: Node }[]).some(
        ({ key }) => !key || (key.name ?? key.value) === 'base',
      ));
  return !movesBase && glob.every((pattern) => pattern !== undefined)
    ? { glob: glob as string[], typeOnly: false }
    : { typeOnly: false };
}

const cssImports = (css: string): Import[] =>
  [
    ...css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(
        /@(?:import|reference)\s+(?:url\(\s*)?(?:"([^"]*)"|'([^']*)'|([^\s"';)]+))/g,
      ),
  ].map((found) => ({
    specifier: (found[1] ?? found[2] ?? found[3]) as string,
    typeOnly: false,
    css: true as const,
  }));

/** A node as it runs: without the casts and brackets around it. */
const bare = (node: Node | undefined): Node | undefined =>
  node &&
  /^(TS\w+Expression|TSTypeAssertion|ParenthesizedExpression)$/.test(
    node.type ?? '',
  )
    ? bare(node.expression as Node)
    : node;

/** The imports that one node of a syntax tree makes itself. */
function nodeImports(node: Node): Import[] {
  const source = node.source as Node | undefined;
  switch (node.type) {
    case 'ImportDeclaration': {
      const named = node.specifiers as Node[];
      const typeOnly =
        node.importKind === 'type' ||
        (named.length > 0 && named.every((one) => one.importKind === 'type'));
      return [{ specifier: textOf(source) as string, typeOnly }];
    }
    case 'ExportAllDeclaration':
    case 'ExportNamedDeclaration':
      return source
        ? [
            {
              specifier: textOf(source) as string,
              typeOnly: node.exportKind === 'type',
            },
          ]
        : [];
    case 'TSImportType':
      return [{ specifier: textOf(source) as string, typeOnly: true }];
    case 'ImportExpression':
      return dynamicImport(source as Node);
    case 'CallExpression': {
      const callee = bare(node.callee as Node) as Node & {
        object?: Node;
        property?: Node;
        computed?: boolean;
      };
      // import.meta.glob, also written import.meta['glob'].
      const called = callee.computed
        ? textOf(callee.property)
        : callee.property?.name;
      return bare(callee.object)?.type === 'MetaProperty' &&
        String(called).startsWith('glob')
        ? [globImport(node.arguments as Node[])]
        : [];
    }
    case 'JSXElement': {
      const opening = node.openingElement as Node;
      const name = (opening.name as Node).name;
      if (name === 'style')
        return (node.children as Node[]).flatMap((child) =>
          cssImports(textOf(child) ?? ''),
        );
      if (name !== 'script') return [];
      const attributes = new Map(
        (opening.attributes as Node[]).map((attribute) => [
          (attribute.name as Node | undefined)?.name,
          attribute.value as Node | null,
        ]),
      );
      // An inline script is left as it is: its src is an address the browser asks for.
      if (attributes.has('is:inline')) return [];
      // A spread may hold the src, which then cannot be read.
      const spread = (opening.attributes as Node[]).some(
        ({ type }) => type === 'JSXSpreadAttribute',
      );
      if (spread) return [{ typeOnly: false }];
      if (!attributes.has('src')) return [];
      const src = textOf(attributes.get('src') ?? undefined);
      return src?.includes('//')
        ? []
        : [{ specifier: src as string, typeOnly: false }];
    }
    default:
      return [];
  }
}

const treeImports = (tree: unknown): Import[] => {
  if (typeof tree !== 'object' || tree === null) return [];
  return [
    ...nodeImports(tree as Node),
    ...Object.values(tree).flatMap(treeImports),
  ];
};

/** Every import a source file writes. Throws on a file the parser cannot read. */
function written(file: string, text: string): Import[] {
  if (extname(file) === '.css') return cssImports(text);
  const astro = extname(file) === '.astro';
  const parsed = astro
    ? astroParser.parse(text)
    : scriptParser.parseSync(file, text);
  const problems = 'errors' in parsed ? parsed.errors : parsed.diagnostics;
  if (problems.length > 0) throw new Error(`${file} cannot be parsed`);
  return treeImports('ast' in parsed ? parsed.ast : parsed.program);
}

// Most imports name files that many others name too, and asking the disk is the slow part.
const FILES = new Map<string, boolean>();
const isFile = (path: string): boolean => {
  const full = join(ROOT, path);
  const known =
    FILES.get(path) ?? (existsSync(full) && statSync(full).isFile());
  FILES.set(path, known);
  return known;
};

const isPackage = (specifier: string): boolean => {
  const parts = specifier.split('/');
  const name = parts.slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
  return (
    /^[a-z]+:/.test(specifier) ||
    builtinModules.includes(name) ||
    existsSync(join(ROOT, 'node_modules', name))
  );
};

/** A path or pattern as one from the project root: Vite reads a leading "/" as the root. */
const fromRoot = (file: string, path: string): string =>
  path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(file), path);

/** The file one written path points at. */
function target(file: string, specifier: string, css: boolean): Edge {
  const path = specifier.split(/[?#]/)[0] as string;
  const found = (base: string): string | undefined =>
    ['', '.ts', '.tsx', '.js', '.mjs', '.astro', '/index.ts']
      .map((ending) => `${base}${ending}`)
      .find(isFile);
  const relative = /^[./]/.test(path);
  const beside = relative || css || !isPackage(path);
  const local = beside ? found(fromRoot(file, path)) : undefined;
  if (local) return { to: local, typeOnly: false };
  if (path.startsWith('/') && isFile(`public${path}`))
    return { to: `public${path}`, typeOnly: false };
  return {
    to: relative ? fromRoot(file, path) : specifier,
    typeOnly: false,
    unresolved: relative || !isPackage(path),
  };
}

/** The files a glob reaches, or nothing when its patterns start from a name this test cannot follow. */
function globbed(file: string, patterns: string[]): Edge[] | undefined {
  if (!patterns.every((pattern) => /^!?[./*]/.test(pattern))) return undefined;
  const path = (pattern: string): string =>
    pattern.startsWith('**') ? pattern : fromRoot(file, pattern);
  const not = patterns.filter((pattern) => pattern.startsWith('!'));
  return globSync(
    patterns.filter((pattern) => !pattern.startsWith('!')).map(path),
    {
      cwd: ROOT,
      exclude: [
        '**/node_modules/**',
        ...not.map((pattern) => path(pattern.slice(1))),
      ],
    },
  )
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => name !== file && isFile(name))
    .map((to) => ({ to, typeOnly: false }));
}

/** The files one source file imports, and whether some path of it cannot be read. */
function importsOf(
  file: string,
  text = readFileSync(join(ROOT, file), 'utf8'),
): { edges: Edge[]; unread: boolean } {
  let unread = false;
  const edges = written(file, text).flatMap((one): Edge[] => {
    if (one.glob) {
      const found = globbed(file, one.glob);
      unread ||= !found;
      return found ?? [];
    }
    if (one.specifier === undefined) {
      unread = true;
      return [];
    }
    const edge = target(file, one.specifier, one.css === true);
    return [{ ...edge, typeOnly: one.typeOnly }];
  });
  return { edges, unread };
}

const matches = (patterns: Patterns, path: string): boolean =>
  [patterns].flat().some((pattern) => new RegExp(pattern).test(path));

/** The names of the rules that one import breaks; a circle is found over all the imports at once. */
const broken = (
  from: string,
  to: string,
  typeOnly: boolean,
  unresolved = false,
): string[] =>
  RULES.filter(
    (rule) =>
      !rule.to.circular &&
      Boolean(rule.to.couldNotResolve) <= unresolved &&
      (!rule.from.path || matches(rule.from.path, from)) &&
      !(rule.from.pathNot && matches(rule.from.pathNot, from)) &&
      (!rule.to.path || matches(rule.to.path, to)) &&
      !(rule.to.pathNot && matches(rule.to.pathNot, to)) &&
      !(typeOnly && rule.to.dependencyTypesNot?.includes('type-only')),
  ).map((rule) => rule.name);

/** What one source file breaks. Inside the theme a path that cannot be read is refused. */
function violations(
  file: string,
  text?: string,
  { edges, unread } = importsOf(file, text),
): string[] {
  return [
    ...(unread && file.startsWith('src/theme/')
      ? [`theme-path-cannot-be-read: ${file}`]
      : []),
    ...edges.flatMap(({ to, typeOnly, unresolved }) =>
      broken(file, to, typeOnly, unresolved).map(
        (rule) => `${rule}: ${file} -> ${to}`,
      ),
    ),
  ];
}

/** The import circles of a graph, each one as the files on it. */
function circles(graph: ReadonlyMap<string, string[]>): string[] {
  const found: string[] = [];
  const done = new Set<string>();
  const walk = (file: string, trail: string[]): void => {
    if (trail.includes(file)) {
      found.push([...trail.slice(trail.indexOf(file)), file].join(' -> '));
      return;
    }
    if (done.has(file)) return;
    for (const next of graph.get(file) ?? []) walk(next, [...trail, file]);
    done.add(file);
  };
  for (const file of graph.keys()) walk(file, []);
  return found;
}

describe('the module rules', () => {
  it('use only what this test applies', () => {
    expect(
      CONFIG.forbidden
        .filter((rule) => rule.severity !== 'error')
        .map((rule) => rule.name),
    ).toEqual(['no-orphans']);
    for (const rule of RULES) {
      expect(['path', 'pathNot']).toEqual(
        expect.arrayContaining(Object.keys(rule.from)),
      );
      expect([
        'path',
        'pathNot',
        'dependencyTypesNot',
        'circular',
        'couldNotResolve',
      ]).toEqual(expect.arrayContaining(Object.keys(rule.to)));
    }
  });

  const LIST = 'src/components/sections/SectionList.astro';
  const HERO = 'src/theme/Hero.astro';

  it.each([
    ['src/layouts/Layout.astro', 'src/theme/sections.ts', 'through'],
    ['src/views/Home.astro', 'src/theme/sections.ts', 'through'],
    ['src/lib/routes.ts', 'src/theme/Hero.astro', 'through'],
    [LIST, 'src/theme/Hero.astro', 'list'],
    ['src/layouts/Layout.astro', 'src/theme/theme.css', 'css'],
    ['src/styles/base.css', 'src/theme/custom.css', 'css'],
    [HERO, 'src/content/pages/home.yaml', 'takes'],
    [HERO, 'src/assets/site/logo.png', 'takes'],
    [HERO, 'src/lib/settings/index.ts', 'takes'],
    [HERO, 'src/lib/pages/index.ts', 'takes'],
    [HERO, 'src/lib/commerce/index.ts', 'takes'],
    [HERO, 'src/components/home/Hero.astro', 'takes'],
    [HERO, 'src/components/site/Header.astro', 'takes'],
    [HERO, 'src/layouts/Layout.astro', 'takes'],
    [HERO, 'astro:content', 'takes'],
  ])('refuses %s to %s', (from, to, rule) => {
    const names: Record<string, string> = {
      through: 'theme-through-section-list',
      list: 'theme-section-list-takes-the-list',
      css: 'theme-css-through-global-css',
      takes: 'theme-takes-ui-and-pure-helpers',
    };
    expect(broken(from, to, false)).toEqual([names[rule]]);
  });

  it.each([
    [LIST, 'src/theme/sections.ts'],
    ['src/styles/global.css', 'src/theme/theme.css'],
    ['src/theme/sections.ts', HERO],
    [HERO, 'src/components/ui/Button.astro'],
    [HERO, 'src/components/icons/Icon.astro'],
    [HERO, 'src/components/ProductCard.astro'],
    [HERO, 'src/components/WhatsAppButton.astro'],
    [HERO, 'src/components/contact/ContactCards.astro'],
    [HERO, 'src/components/contact/ContactForm.astro'],
    [HERO, 'src/lib/money.ts'],
    [HERO, 'src/lib/home/catalog.ts'],
    [HERO, 'astro:assets'],
    ['src/components/sections/SectionList.test.ts', 'src/theme/sections.ts'],
  ])('allows %s to %s', (from, to) => {
    expect(broken(from, to, false)).toEqual([]);
  });

  it('lets a theme component take a type from anywhere', () => {
    expect(broken(HERO, 'src/lib/pages/sections.ts', true)).toEqual([]);
  });

  it('lists in docs/theming.md the core parts a theme may use', () => {
    const rule = RULES.find(
      (one) => one.name === 'theme-takes-ui-and-pure-helpers',
    );
    const parts = [rule?.to.pathNot]
      .flat()
      .flatMap(
        (pattern) =>
          /^\^src\/components\/\((.+)\)\\\.astro\$$/
            .exec(pattern ?? '')?.[1]
            ?.split('|') ?? [],
      );
    const docs = readFileSync(join(ROOT, 'docs/theming.md'), 'utf8');
    const listed = [...docs.matchAll(/^\| `([\w/]+)\.astro` \|/gm)].map(
      (found) => found[1],
    );
    expect(listed.toSorted()).toEqual(parts.toSorted());
    for (const part of parts)
      expect(isFile(`src/components/${part}.astro`)).toBe(true);
  });

  // The stand-ins for a theme's featured and offers sections (SectionList.test.ts) take nothing a theme may not.
  it.each(['ThemeFeatured', 'ThemeOffers'])(
    'allows what %s.astro imports to a theme',
    (name) => {
      const { edges } = importsOf(`src/components/sections/test/${name}.astro`);
      expect(edges.length).toBeGreaterThan(0);
      expect(
        edges.flatMap(({ to, typeOnly }) => broken(HERO, to, typeOnly)),
      ).toEqual([]);
    },
  );

  it.each([
    ['components-not-to-pages', "import Home from '../../views/Home.astro';"],
    ['settings-access', "import sku from '../../data/settings/sku.json';"],
    ['shopify-is-removable', "import '../../lib/shopify/checkout';"],
    ['content-language-server-only', "import '../../lib/content-language';"],
    ['no-test-in-production', "import '../sections/test/Replacement.astro';"],
    ['not-to-unresolvable', "import '../../lib/nowhere';"],
    ['not-to-unresolvable', "import 'no-such-package';"],
  ])('applies %s to an .astro file', (rule, line) => {
    const found = violations(
      'src/components/home/Card.astro',
      `---\n${line}\n---\n`,
    );
    expect(found.map((one) => one.split(':')[0])).toEqual([rule]);
  });

  const SETTINGS = 'src/lib/settings/index.ts';

  it.each([
    ['a static import', "---\nimport '../lib/settings';\n---"],
    ['a re-export', "---\nexport * from '../lib/settings';\n---"],
    ['a path from the root', "---\nimport '/src/lib/settings';\n---"],
    [
      'import.meta.glob',
      "---\nimport.meta.glob('../lib/settings/{index,none}.ts');\n---",
    ],
    [
      'a glob from the root',
      "---\nimport.meta.glob(['/src/lib/settings/index.ts'], { eager: true });\n---",
    ],
    [
      'import() in an expression of the markup',
      "<p>{await import('../lib/settings')}</p>",
    ],
    [
      'import.meta.glob behind a cast',
      "---\n(import.meta as any).glob('../lib/settings/{index,none}.ts');\n---",
    ],
    [
      'import.meta.glob by its name in brackets',
      "---\nimport.meta['glob']('../lib/settings/{index,none}.ts');\n---",
    ],
    ['import() in an attribute', "<p title={import('../lib/settings')}></p>"],
    [
      'import() in markup inside an expression',
      "<ul>{[1].map(() => <li>{import('../lib/settings')}</li>)}</ul>",
    ],
    ['a script', "<script>import '../lib/settings';</script>"],
    [
      'import() in a script',
      "<script>void import('../lib/settings');</script>",
    ],
    ['the src of a script', '<script src="../lib/settings/index.ts"></script>'],
    [
      'the src of a script, from the root',
      '<script src="/src/lib/settings/index.ts"></script>',
    ],
  ])('sees %s', (_form, text) => {
    expect(violations(HERO, text)).toEqual([
      `theme-takes-ui-and-pure-helpers: ${HERO} -> ${SETTINGS}`,
    ]);
  });

  it.each([
    ['in a style block', "<style>@import '../styles/base.css';</style>"],
    ['without quotes', '<style>@import url(../styles/base.css);</style>'],
    ['without "./"', "<style>@reference '../styles/base.css';</style>"],
  ])('sees an @import %s', (_form, text) => {
    expect(violations(HERO, text)).toEqual([
      `theme-takes-ui-and-pure-helpers: ${HERO} -> src/styles/base.css`,
    ]);
  });

  it('sees an @import without quotes in a stylesheet', () => {
    expect(
      violations('src/styles/base.css', '@import url(../theme/custom.css);'),
    ).toEqual([
      'theme-css-through-global-css: src/styles/base.css -> src/theme/custom.css',
    ]);
  });

  it.each([
    [
      'import() of a variable',
      '---\nconst path = String(1);\nawait import(path);\n---',
    ],
    [`import() with a \${…} path`, `<p>{import(\`../lib/\${1}\`)}</p>`],
    [
      'a glob of a variable',
      '---\nconst all = String(1);\nimport.meta.glob(all);\n---',
    ],
    [
      'a glob with another base',
      "---\nimport.meta.glob('./*', { base: '../lib' });\n---",
    ],
    ['a glob from a name', "---\nimport.meta.glob('@lib/*');\n---"],
    ['a script src held in a value', '<script src={String(1)}></script>'],
    [
      'a script with spread attributes',
      '---\nconst src = String(1);\n---\n<script {...{ src }}></script>',
    ],
  ])('refuses inside the theme %s, and nowhere else', (_form, text) => {
    expect(violations(HERO, text)).toContain(
      `theme-path-cannot-be-read: ${HERO}`,
    );
    expect(
      violations('src/components/home/Card.astro', text).join(),
    ).not.toContain('cannot-be-read');
  });

  it(`follows a \${…} path and the folder a glob reaches, outside the theme too`, () => {
    const found = (line: string) =>
      violations('src/components/home/Card.astro', `---\n${line}\n---\n`);
    const rule =
      'settings-access: src/components/home/Card.astro -> src/data/settings/sku.json';
    expect(
      found(`await import(\`../../data/settings/\${1}.json\`);`),
    ).toContain(rule);
    expect(found("import.meta.glob('../../data/settings/*.json');")).toContain(
      rule,
    );
    expect(
      found(
        "import.meta.glob(['../../data/settings/*.json', '!**/sku.json']);",
      ),
    ).not.toContain(rule);
  });

  it('refuses nothing in an address, an inline script, a comment or a string', () => {
    const text = [
      '---',
      "// import '../lib/settings';",
      'const text = "import(\'../lib/settings\')";',
      '---',
      '<!-- <script src="../lib/settings/index.ts"></script> -->',
      '<script src="https://example.com/a.js"></script>',
      '<script is:inline src="/a.js"></script>',
      '<style>/* @import "../styles/base.css"; */</style>',
    ].join('\n');
    expect(violations(HERO, text)).toEqual([]);
  });

  it('tells a type import from one that stays in the build', () => {
    const astro = [
      '---',
      "import type { A } from './a';",
      "import { type B } from './b';",
      "import C, { type D } from './c';",
      "export { E } from './e';",
      "export type { F } from './f';",
      '---',
    ].join('\n');
    expect(written('src/x.astro', astro)).toEqual([
      { specifier: './a', typeOnly: true },
      { specifier: './b', typeOnly: true },
      { specifier: './c', typeOnly: false },
      { specifier: './e', typeOnly: false },
      { specifier: './f', typeOnly: true },
    ]);
  });

  it('finds a circle of imports', () => {
    const graph = new Map([
      ['a', ['b']],
      ['b', ['c']],
      ['c', ['a']],
      ['d', ['a']],
    ]);
    expect(circles(graph)).toEqual(['a -> b -> c -> a']);
    expect(circles(new Map([['a', ['b']]]))).toEqual([]);
  });

  it('sees the two entry files', () => {
    const imported = (file: string) =>
      importsOf(file).edges.map(({ to }) => to);
    expect(imported(LIST)).toContain('src/theme/sections.ts');
    expect(imported('src/styles/global.css')).toEqual(
      expect.arrayContaining(['src/theme/theme.css', 'src/theme/custom.css']),
    );
  });

  it('are broken by no file of src/', () => {
    const files = readdirSync(join(ROOT, 'src'), {
      encoding: 'utf8',
      recursive: true,
    })
      .map((name) => `src/${name.replaceAll('\\', '/')}`)
      .filter((file) =>
        ['.astro', '.css', '.ts', '.tsx', '.js', '.mjs'].includes(
          extname(file),
        ),
      )
      .filter((file) => !file.includes('test/fixtures'));
    const read = new Map(files.map((file) => [file, importsOf(file)]));
    expect(
      [...read].flatMap(([file, imports]) =>
        violations(file, undefined, imports),
      ),
    ).toEqual([]);
    const graph = new Map(
      [...read].map(([file, { edges }]) => [file, edges.map(({ to }) => to)]),
    );
    expect(circles(graph)).toEqual([]);
    // It reads every file of src/, which can take several seconds on a busy machine.
  }, 30_000);
});
