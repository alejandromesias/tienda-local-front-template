// Keeps private data out of a public repository. The names, addresses, brands and phone
// numbers of a private list must not get in, not even in a commit that a later one undoes.
//
// The names are not written here: the list is private. It is read from the PRIVATE_NAMES environment variable (a
// secret in CI) or from the file info/private-names of the git folder, which git never tracks and every worktree
// shares. One regular expression per line, upper and lower case alike; `#` starts a comment line. A missing or empty
// list fails: a check that looked for nothing must not pass. Ecuadorian mobile numbers need no list: every one except
// the fake number is refused.
//
// A store that was set up (template.json) has no data of the template to keep out and writes its own phone: the
// mobile-number rule is off there, and with no list of its own the check says so and passes. Not while the checkout
// still belongs to the template's repository: what it pushes would be public there.
//
// Usage: node scripts/check-private-names.ts [--staged | --message <file> | --range <from>..<to>]
//   (none)     every tracked file, its path included
//   --staged   the lines and paths of the staged changes (the pre-commit hook)
//   --message  a commit message (the commit-msg hook)
//   --range    the lines, paths and message of each commit in the range, merge commits included (CI)
// A finding gives the place and the number of the list's line, not the text that matched: CI logs are public. A path
// that matches is printed whole, since a reader could not find the file otherwise.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readTemplateRecord, wasSetUp } from '../src/lib/template-record.ts';
import { originName, sameRepository } from './lib/repository.ts';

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

/** What one file gives to the check. */
interface FileLines {
  readonly path: Line;
  readonly lines: readonly Line[];
}

/** Stands for the content of a file the check cannot read. */
const UNREADABLE = '\0';

const MAX_BUFFER = 512 * 1024 * 1024;

/**
 * An Ecuadorian mobile number: 593 (also +593, 00593 or in brackets) or 0, then 9 and eight digits, in groups divided
 * by up to two spaces, dots or dashes. The code may be followed by "(0)", and the first group may be in brackets. A
 * decimal such as 0.09… is not one.
 */
const MOBILE =
  /(?<![\dA-Za-z]|\d\.)(?:\(?(?:\+|00)?593\)?[\s.-]{0,2}(?:\(0\))?[\s.-]{0,2}\(?9[\s.-]{0,2}|\(?09)\d\)?(?:[\s.-]{0,2}\d){7}(?!\d)/g;

/** The national digits of the fake number, 0990000000 or 593990000000: the one that may be written. */
const FAKE_MOBILE = '990000000';

/** The text with its escapes, of an address (%3A) or a string (\\n), undone: their last letter would hide a number. */
const readable = (text: string): string =>
  text
    .replace(/%([2-7][0-9a-f])/gi, (_, code: string) =>
      String.fromCharCode(Number.parseInt(code, 16)),
    )
    .replace(/\\[nrt]/g, ' ');

/** True when the text holds an Ecuadorian mobile number other than the fake one. */
export function holdsRealMobile(text: string): boolean {
  return [...readable(text).matchAll(MOBILE)].some(
    ([number]) => number.replace(/\D/g, '').slice(-9) !== FAKE_MOBILE,
  );
}

/** The rules of a list: one per line, numbered as in the list. Throws when it holds none. */
export function parseList(list: string): Rule[] {
  if (/[\0\uFFFD]/.test(list)) {
    throw new Error('The private list is not saved as UTF-8.');
  }
  const rules = list.split(/\r?\n/).flatMap((line, index) => {
    const source = line.trim();
    if (source === '' || source.startsWith('#')) return [];
    const name = `line ${index + 1} of the private list`;
    try {
      return [{ name, pattern: new RegExp(source, 'i') }];
    } catch {
      // The engine's own message holds the pattern, which must not reach a public log.
      throw new Error(`${name} is not a valid regular expression.`);
    }
  });
  if (rules.length === 0) throw new Error('The private list is empty.');
  return rules;
}

/** What is wrong with the lines: one text for each rule that matches, with its place. */
export function findPrivate(
  lines: readonly Line[],
  rules: readonly Rule[],
  { mobileNumbers = true } = {},
): string[] {
  return lines.flatMap(({ place, text }) => [
    ...rules
      .filter(({ pattern }) => pattern.test(text))
      .map(({ name }) => `${place}: ${name}`),
    ...(mobileNumbers && holdsRealMobile(text)
      ? [`${place}: a real mobile number`]
      : []),
    ...(text === UNREADABLE
      ? [`${place}: not plain text, so it cannot be checked`]
      : []),
  ]);
}

/** Files that are not text: pictures, fonts, video and documents. A quoted path (git quotes odd names) ends in `"`. */
const BINARY_FILE =
  /\.(?:avif|gif|ico|jpe?g|mp4|otf|pdf|png|ttf|webm|webp|woff2?)"?$/i;

/**
 * A zero byte means the file is not plain text. For a picture or a font that is normal, and only its path counts.
 * Any other file could hide a name from the check (UTF-16 text does), so it is a problem of its own.
 */
function withoutBinary({ path: file, lines }: FileLines): Line[] {
  if (!lines.some(({ text }) => text.includes('\0'))) return [file, ...lines];
  return BINARY_FILE.test(file.text)
    ? [file]
    : [file, { place: file.place, text: UNREADABLE }];
}

/** The lines of a file, its path first. */
export function linesOfFile(file: string, content: Buffer): Line[] {
  return withoutBinary({
    path: { place: `${file} (path)`, text: file },
    lines: content
      .toString('utf8')
      .split('\n')
      .map((text, index) => ({ place: `${file}:${index + 1}`, text })),
  });
}

/**
 * The lines a patch adds, with the path of each file it touches. `git log` output is accepted too: its commit line
 * names the place, and its message (indented by git) is read like any other line. A deleted file gives nothing, so a
 * commit can take a name out.
 */
export function linesOfPatch(patch: string): Line[] {
  const result: Line[] = [];
  let commit = '';
  let file: { path: Line; lines: Line[] } | undefined;
  let inHunk = false;
  // True in the rest of a deleted file's section, which is neither a file to read nor the commit's message.
  let skipped = false;
  const closeFile = (): void => {
    for (const line of file ? withoutBinary(file) : []) result.push(line);
    file = undefined;
    inHunk = false;
    skipped = false;
  };
  for (const text of patch.split('\n')) {
    const started = /^commit ([0-9a-f]{12})/.exec(text);
    if (started) {
      closeFile();
      commit = `${started[1]} `;
    } else if (text.startsWith('diff --git ')) {
      closeFile();
      const name = text.slice('diff --git '.length);
      file = {
        path: { place: `${commit}${name} (path)`, text: name },
        lines: [],
      };
    } else if (file && !inHunk && text.startsWith('deleted file mode ')) {
      file = undefined;
      skipped = true;
    } else if (file && text.startsWith('@@')) {
      inHunk = true;
    } else if (file) {
      if (inHunk && text.startsWith('+')) {
        file.lines.push({
          place: file.path.place.replace(/ \(path\)$/, ''),
          text: text.slice(1),
        });
      }
    } else if (commit !== '' && !skipped) {
      result.push({ place: `${commit}message`, text: text.trimStart() });
    }
  }
  closeFile();
  return result;
}

function git(cwd: string, ...args: string[]): Buffer {
  return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    cwd,
    maxBuffer: MAX_BUFFER,
  });
}

const listFile = (): string =>
  path.resolve(
    git('.', 'rev-parse', '--git-common-dir').toString().trim(),
    'info',
    'private-names',
  );

/** The private list: the environment variable first, then the file in the git folder; nothing when there is none. */
function readList(): string | undefined {
  const fromEnvironment = process.env.PRIVATE_NAMES;
  if (fromEnvironment) return fromEnvironment;
  const file = listFile();
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
}

/**
 * The lines of a commit message as git will keep it: without the diff that `commit --verbose` adds under a scissors
 * line, and without the notes git writes at the end for the editor. Those have an empty comment line among them, which
 * tells them from a message that ends in lines with a `#`.
 */
export function linesOfMessage(message: string): Line[] {
  const lines = (message.split(/^# -+ >8 -+$/m, 1)[0] ?? '').split(/\r?\n/);
  while (lines.at(-1)?.trim() === '') lines.pop();
  const last = lines.findLastIndex((line) => !line.startsWith('#'));
  const notes = lines.slice(last + 1);
  const kept = notes.includes('#') ? lines.slice(0, last + 1) : lines;
  return kept.map((text) => ({ place: 'commit message', text }));
}

/** The lines the arguments ask for, read in the folder `cwd` (the root of a checkout). */
export function linesToScan(argv: readonly string[], cwd = '.'): Line[] {
  const [mode, value] = argv;
  if (mode === undefined) {
    return git(cwd, 'ls-files', '-z')
      .toString()
      .split('\0')
      .filter((file) => file !== '' && existsSync(path.join(cwd, file)))
      .flatMap((file) => linesOfFile(file, readFileSync(path.join(cwd, file))));
  }
  if (mode === '--message' && value !== undefined) {
    return linesOfMessage(readFileSync(path.resolve(cwd, value), 'utf8'));
  }
  // --text: without it a `-diff` attribute would hide a text file. Binary files are left out above.
  // The other options undo what a person's own git settings may change.
  const options = [
    '--unified=0',
    '--text',
    '--no-color',
    '--no-ext-diff',
    '--no-textconv',
    '--no-renames',
  ];
  if (mode === '--staged') {
    return linesOfPatch(git(cwd, 'diff', '--cached', ...options).toString());
  }
  if (mode === '--range' && value?.includes('..')) {
    // By default git log shows no patch for a merge commit, and a line can be added in one.
    const log = [
      'log',
      '--patch',
      '--diff-merges=first-parent',
      '--no-abbrev-commit',
    ];
    return linesOfPatch(
      git(cwd, ...log, '--format=medium', ...options, value).toString(),
    );
  }
  throw new Error(
    'Usage: check-private-names.ts [--staged | --message <file> | --range <from>..<to>]',
  );
}

function main(argv: readonly string[]): number {
  const list = readList();
  // The root of the checkout: from a subfolder git would list that folder alone.
  const root = git('.', 'rev-parse', '--show-toplevel').toString().trim();
  const record = readTemplateRecord(root);
  const template =
    record !== undefined &&
    [process.env.GITHUB_REPOSITORY ?? '', originName(root)].some((name) =>
      sameRepository(name, record.repository),
    );
  const store = wasSetUp(record) && !template;
  if (wasSetUp(record) && template) {
    console.error(
      "private names: this store was set up, but its repository is still the template's, which is public, so the check is as strict as there. Point `origin` at the store's own repository (docs/store-and-core.md).",
    );
  }
  if (list === undefined) {
    if (store) {
      console.log(
        'private names: not checked, this store was set up and has no private list of its own.',
      );
      return 0;
    }
    throw new Error(
      `The private list is missing. Put it in ${listFile()}, or in PRIVATE_NAMES (docs/development.md, "Private names").`,
    );
  }
  const rules = parseList(list);
  const lines = linesToScan(argv, root);
  const problems = findPrivate(lines, rules, { mobileNumbers: !store });
  for (const problem of problems) console.error(problem);
  console.log(
    `private names: ${lines.length} lines, ${rules.length} patterns, ${problems.length} problem(s)`,
  );
  return problems.length === 0 ? 0 : 1;
}

// The real path: through a link the two would differ, and the check would end without looking at anything.
if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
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
