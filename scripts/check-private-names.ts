// Keeps private data out of a public repository. The code of this template comes from a real store, so its name,
// address, brands and phone numbers must not get in, not even in a commit that a later one undoes.
//
// The names are not written here: the list is private. It is read from the PRIVATE_NAMES environment variable (a
// secret in CI) or from the file info/private-names of the git folder, which git never tracks and every worktree
// shares. One regular expression per line, upper and lower case alike; `#` starts a comment line. A missing or empty
// list fails: a check that looked for nothing must not pass. Ecuadorian mobile numbers need no list: every one except
// the fake number is refused.
//
// Usage: node scripts/check-private-names.ts [--staged | --range <from>..<to>]
//   (none)     every tracked file, its path included
//   --staged   the lines and paths of the staged changes (the pre-commit hook)
//   --range    the lines, paths and message of each commit in the range (CI)
// A finding gives the place and the number of the list's line, never the text: CI logs are public.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** One pattern to look for, and how a finding names it. */
export interface Rule {
  readonly name: string;
  readonly pattern: RegExp;
}

/** A piece of text and where it stands. */
export interface Line {
  readonly place: string;
  readonly text: string;
}

const MAX_BUFFER = 512 * 1024 * 1024;

/**
 * An Ecuadorian mobile number: 593 or 0, then 9 and eight digits, in groups divided by up to two spaces, dots or
 * dashes. The code may be followed by "(0)", and the first group may be in brackets.
 */
const MOBILE =
  /(?<![\dA-Za-z.])(?:\+?593[\s.-]{0,2}(?:\(0\))?[\s.-]{0,2}|\(?0)9\d\)?(?:[\s.-]{0,2}\d){7}(?!\d)/g;

/** The national digits of the fake number, 0990000000 or 593990000000: the one that may be written. */
const FAKE_MOBILE = '990000000';

/** True when the text holds an Ecuadorian mobile number other than the fake one. */
export function holdsRealMobile(text: string): boolean {
  return [...text.matchAll(MOBILE)].some(
    ([number]) => number.replace(/\D/g, '').slice(-9) !== FAKE_MOBILE,
  );
}

/** The rules of a list: one per line, numbered as in the list. Throws when it holds none. */
export function parseList(list: string): Rule[] {
  const rules = list.split(/\r?\n/).flatMap((line, index) => {
    const source = line.trim();
    if (source === '' || source.startsWith('#')) return [];
    return [
      {
        name: `line ${index + 1} of the private list`,
        pattern: new RegExp(source, 'i'),
      },
    ];
  });
  if (rules.length === 0) throw new Error('The private list is empty.');
  return rules;
}

/** What is wrong with the lines: one text for each rule that matches, with its place. */
export function findPrivate(
  lines: readonly Line[],
  rules: readonly Rule[],
): string[] {
  return lines.flatMap(({ place, text }) => [
    ...rules
      .filter(({ pattern }) => pattern.test(text))
      .map(({ name }) => `${place}: ${name}`),
    ...(holdsRealMobile(text) ? [`${place}: a real mobile number`] : []),
  ]);
}

/** The lines of a file, its path first. A binary file (one with a zero byte) gives its path alone. */
export function linesOfFile(file: string, content: Buffer): Line[] {
  const path: Line = { place: `${file} (path)`, text: file };
  if (content.includes(0)) return [path];
  return [
    path,
    ...content
      .toString('utf8')
      .split('\n')
      .map((text, index) => ({ place: `${file}:${index + 1}`, text })),
  ];
}

/**
 * The lines a patch adds, with the path of each file it touches. `git log` output is accepted too: its commit line
 * names the place, and its message (indented by git) is read like any other line.
 */
export function linesOfPatch(patch: string): Line[] {
  const lines: Line[] = [];
  let commit = '';
  let file = '';
  let inHunk = false;
  for (const text of patch.split('\n')) {
    const started = /^commit ([0-9a-f]{12})/.exec(text);
    if (started) {
      commit = `${started[1]} `;
      file = 'message';
      inHunk = false;
    } else if (text.startsWith('diff --git ')) {
      file = text.slice('diff --git '.length);
      inHunk = false;
      lines.push({ place: `${commit}${file} (path)`, text: file });
    } else if (text.startsWith('@@')) {
      inHunk = true;
    } else if (inHunk ? text.startsWith('+') : file === 'message') {
      lines.push({ place: `${commit}${file}`, text: text.slice(1) });
    }
  }
  return lines;
}

function git(...args: string[]): Buffer {
  return execFileSync('git', args, { maxBuffer: MAX_BUFFER });
}

/** The private list: the environment variable first, then the file in the git folder. */
function readList(): string {
  const fromEnvironment = process.env.PRIVATE_NAMES;
  if (fromEnvironment) return fromEnvironment;
  const folder = git('rev-parse', '--git-common-dir').toString().trim();
  const file = path.resolve(folder, 'info', 'private-names');
  if (existsSync(file)) return readFileSync(file, 'utf8');
  throw new Error(
    `The private list is missing. Put it in ${file}, or in PRIVATE_NAMES (docs/development.md, "Private names").`,
  );
}

function linesToScan(argv: readonly string[]): Line[] {
  const [mode, range] = argv;
  if (mode === undefined) {
    return git('ls-files', '-z')
      .toString()
      .split('\0')
      .filter((file) => file !== '' && existsSync(file))
      .flatMap((file) => linesOfFile(file, readFileSync(file)));
  }
  const options = ['--unified=0', '--no-color', '--no-ext-diff', '--text'];
  if (mode === '--staged') {
    return linesOfPatch(git('diff', '--cached', ...options).toString());
  }
  if (mode === '--range' && range?.includes('..')) {
    return linesOfPatch(
      git('log', '--patch', '--format=medium', ...options, range).toString(),
    );
  }
  throw new Error(
    'Usage: check-private-names.ts [--staged | --range <from>..<to>]',
  );
}

function main(argv: readonly string[]): number {
  const rules = parseList(readList());
  const lines = linesToScan(argv);
  const problems = findPrivate(lines, rules);
  for (const problem of problems) console.error(problem);
  console.log(
    `private names: ${lines.length} lines, ${rules.length} patterns, ${problems.length} problem(s)`,
  );
  return problems.length === 0 ? 0 : 1;
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(
      `private names: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 2;
  }
}
