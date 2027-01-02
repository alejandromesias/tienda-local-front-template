import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * The theme boundaries, on the files dependency-cruiser does not read: the imports of every .astro and
 * .css file of src/ against the rules named theme-* in its config, which holds for the .ts files.
 */
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

type Patterns = string | string[];
interface Rule {
  name: string;
  from: { path?: Patterns; pathNot?: Patterns };
  to: { path?: Patterns; pathNot?: Patterns; dependencyTypesNot?: string[] };
}
interface Import {
  specifier: string;
  typeOnly: boolean;
}

const RULES = (
  createRequire(import.meta.url)(
    '../../tooling/dependency-cruiser/dependency-cruiser.cjs',
  ) as { forbidden: Rule[] }
).forbidden.filter((rule) => rule.name.startsWith('theme-'));

/** The code of an .astro file: its frontmatter and its scripts. */
function astroCode(text: string): string[] {
  const frontmatter = /^---\r?\n([\s\S]*?)^---/m.exec(text)?.[1] ?? '';
  const scripts = [
    ...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi),
  ];
  return [frontmatter, ...scripts.map((found) => found[1] as string)];
}

const onlyTypes = (node: ts.ImportDeclaration): boolean => {
  const clause = node.importClause;
  if (!clause) return false;
  if (clause.phaseModifier === ts.SyntaxKind.TypeKeyword) return true;
  const named = clause.namedBindings;
  return (
    !clause.name &&
    named !== undefined &&
    ts.isNamedImports(named) &&
    named.elements.length > 0 &&
    named.elements.every((element) => element.isTypeOnly)
  );
};

/** Every module a piece of TypeScript imports, re-exports or loads with import(). */
function codeImports(code: string): Import[] {
  const found: Import[] = [];
  const add = (node: ts.Node | undefined, typeOnly: boolean): void => {
    if (node && ts.isStringLiteralLike(node))
      found.push({ specifier: node.text, typeOnly });
  };
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node))
      add(node.moduleSpecifier, onlyTypes(node));
    else if (ts.isExportDeclaration(node))
      add(node.moduleSpecifier, node.isTypeOnly);
    else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword
    )
      add(node.arguments[0], false);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('code.ts', code, ts.ScriptTarget.Latest));
  return found;
}

const cssImports = (css: string): Import[] =>
  [
    ...css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/@(?:import|reference)\s+(?:url\()?["']([^"']+)["']/g),
  ].map((found) => ({ specifier: found[1] as string, typeOnly: false }));

/** The imported file as a path from the project root; a package keeps its name. */
function target(file: string, specifier: string): string {
  if (!specifier.startsWith('.')) return specifier;
  const path = posix.join(
    posix.dirname(file),
    specifier.split('?')[0] as string,
  );
  const found = ['', '.ts', '.astro', '/index.ts']
    .map((ending) => `${path}${ending}`)
    .find((candidate) => {
      const full = join(ROOT, candidate);
      return existsSync(full) && statSync(full).isFile();
    });
  return found ?? path;
}

const matches = (patterns: Patterns, path: string): boolean =>
  [patterns].flat().some((pattern) => new RegExp(pattern).test(path));

/** The names of the theme rules that one import breaks. */
const broken = (from: string, to: string, typeOnly: boolean): string[] =>
  RULES.filter(
    (rule) =>
      (!rule.from.path || matches(rule.from.path, from)) &&
      !(rule.from.pathNot && matches(rule.from.pathNot, from)) &&
      (!rule.to.path || matches(rule.to.path, to)) &&
      !(rule.to.pathNot && matches(rule.to.pathNot, to)) &&
      !(typeOnly && rule.to.dependencyTypesNot?.includes('type-only')),
  ).map((rule) => rule.name);

/** The imports of one .astro or .css file of the project. */
function importsOf(file: string): { to: string; typeOnly: boolean }[] {
  const text = readFileSync(join(ROOT, file), 'utf8');
  const imports =
    extname(file) === '.css'
      ? cssImports(text)
      : astroCode(text).flatMap(codeImports);
  return imports.map(({ specifier, typeOnly }) => ({
    to: target(file, specifier),
    typeOnly,
  }));
}

describe('the theme rules', () => {
  it('use only what this test applies', () => {
    expect(RULES).toHaveLength(4);
    for (const rule of RULES) {
      expect(['path', 'pathNot']).toEqual(
        expect.arrayContaining(Object.keys(rule.from)),
      );
      expect(['path', 'pathNot', 'dependencyTypesNot']).toEqual(
        expect.arrayContaining(Object.keys(rule.to)),
      );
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
    [HERO, 'src/data/settings/sku.json', 'takes'],
    [HERO, 'src/lib/settings/index.ts', 'takes'],
    [HERO, 'src/lib/pages/index.ts', 'takes'],
    [HERO, 'src/lib/commerce/index.ts', 'takes'],
    [HERO, 'src/components/home/Hero.astro', 'takes'],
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

  it('reads the imports of frontmatter, scripts and stylesheets', () => {
    const astro = [
      '---',
      "import type { A } from './a';",
      "import { type B } from './b';",
      "import C, { type D } from './c';",
      "export { E } from './e';",
      '---',
      '<p></p>',
      '<script>',
      "  import './f';",
      "  void import('./g');",
      '</script>',
    ].join('\n');
    expect(astroCode(astro).flatMap(codeImports)).toEqual([
      { specifier: './a', typeOnly: true },
      { specifier: './b', typeOnly: true },
      { specifier: './c', typeOnly: false },
      { specifier: './e', typeOnly: false },
      { specifier: './f', typeOnly: false },
      { specifier: './g', typeOnly: false },
    ]);
    expect(cssImports('/* @import "./x.css"; */\n@import "./y.css";')).toEqual([
      { specifier: './y.css', typeOnly: false },
    ]);
  });

  it('sees the two entry files', () => {
    expect(importsOf(LIST).map(({ to }) => to)).toContain(
      'src/theme/sections.ts',
    );
    expect(importsOf('src/styles/global.css').map(({ to }) => to)).toEqual(
      expect.arrayContaining(['src/theme/theme.css', 'src/theme/custom.css']),
    );
  });

  it('are broken by no .astro or .css file', () => {
    const found = readdirSync(join(ROOT, 'src'), {
      encoding: 'utf8',
      recursive: true,
    })
      .map((name) => `src/${name.replaceAll('\\', '/')}`)
      .filter((file) => ['.astro', '.css'].includes(extname(file)))
      .flatMap((file) =>
        importsOf(file).flatMap(({ to, typeOnly }) =>
          broken(file, to, typeOnly).map((rule) => `${rule}: ${file} -> ${to}`),
        ),
      );
    expect(found).toEqual([]);
  });
});
