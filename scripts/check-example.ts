// Builds and unit-tests the store with an example's files in place, so that the core does not tie itself to the store
// in place. Everything happens in a copy of the checkout in a temporary folder: its tracked files and what is not
// committed yet, with the example's files in place of the store's theme and content. The working
// tree is not touched, and the copy is deleted also after a failure. The packages are linked from this checkout's
// node_modules, as scripts/lib/link-modules.ts does for a mutation run, or installed when it has none.
//
// A store that was set up (template.json) has no example: there is then nothing to check, and it says so.
//
// Usage: node scripts/check-example.ts [<folder of examples/>]   (from the root; the only example needs no name)
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readTemplateRecord, wasSetUp } from '../src/lib/template-record.ts';
import { parseLayers } from './check-layers.ts';
import { findLinks, linkModules, unlinkLink } from './lib/link-modules.ts';

/** What runs in the copy, one after another. The tests of scripts/ are left out: they read nothing of a store. */
export const STEPS: readonly string[] = [
  'npm test -- --project app --project store',
  'npm run build',
];

/** Runs one command in a folder, and gives its exit code. */
export type Run = (command: string, cwd: string) => number;

// What npm sets for the script it runs and would point a nested npm back at this checkout.
const OF_THIS_RUN = /^(?:INIT_CWD|npm_config_local_prefix|npm_package_.*)$/i;

const run: Run = (command, cwd) =>
  spawnSync(command, {
    cwd,
    env: Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !OF_THIS_RUN.test(name)),
    ),
    stdio: 'inherit',
    shell: true,
  }).status ?? 1;

/** The examples in examples/. */
function exampleFolders(root: string): string[] {
  const examples = path.join(root, 'examples');
  return existsSync(examples)
    ? readdirSync(examples, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [];
}

/** True for a store that was set up and has no example: the only case with nothing to check. */
export const nothingToCheck = (root: string): boolean =>
  exampleFolders(root).length === 0 && wasSetUp(readTemplateRecord(root));

/** The example to use: the one asked for, or the only one. */
export function pickExample(root: string, asked?: string): string {
  const folders = exampleFolders(root);
  const found =
    asked === undefined && folders.length === 1
      ? folders[0]
      : folders.find((folder) => folder === asked);
  if (found !== undefined) return found;
  if (folders.length === 0) {
    throw new Error(
      'There is no example in examples/. Only a store that was set up has none (docs/store-and-core.md).',
    );
  }
  throw new Error(
    `Name one of the examples: npm run check:example -- <${folders.join(' | ')}>`,
  );
}

/** Copies the checkout at `root` as it is now: tracked files and new ones, and nothing git ignores. */
function copyCheckout(root: string, copy: string): void {
  const files = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: root, maxBuffer: 64 * 1024 * 1024 },
  )
    .toString()
    .split('\0')
    .filter((file) => file !== '' && existsSync(path.join(root, file)));
  for (const file of files) {
    const target = path.join(copy, file);
    mkdirSync(path.dirname(target), { recursive: true });
    cpSync(path.join(root, file), target, { verbatimSymlinks: true });
  }
}

function placeExample(copy: string, example: string): void {
  const from = path.join(copy, 'examples', example);
  // The theme and content of the store in place go first: a core file tied to one of them must fail. Its config stays,
  // since an example need not have all of it.
  const { layers } = parseLayers(
    readFileSync(path.join(copy, 'layers.json'), 'utf8'),
  );
  for (const entry of [...layers.theme, ...layers.content])
    rmSync(path.join(copy, entry), { recursive: true, force: true });
  for (const name of readdirSync(from)) {
    if (name === 'README.md') continue;
    cpSync(path.join(from, name), path.join(copy, name), { recursive: true });
  }
}

/** Deletes the copy. Its links are removed first, by themselves: what they point at is this checkout's. */
function removeCopy(copy: string): void {
  for (const link of findLinks(copy)) unlinkLink(link);
  rmSync(copy, { recursive: true, force: true, maxRetries: 5 });
}

/** Runs the steps on a copy of `root` with the example in place. True when all of them passed. */
export function checkExample(
  root: string,
  example: string,
  command: Run = run,
  temporary: string = tmpdir(),
): boolean {
  // The long form of the folder: a short Windows name (RUNNER~1) misleads the build.
  const copy = realpathSync.native(
    mkdtempSync(path.join(temporary, 'example-store-')),
  );
  try {
    copyCheckout(root, copy);
    placeExample(copy, example);
    if (existsSync(path.join(root, 'node_modules'))) linkModules(root, copy);
    else if (command('npm ci', copy) !== 0) return false;
    for (const step of STEPS) {
      console.log(`\n=== ${step}, with examples/${example} in ${copy}`);
      if (command(step, copy) !== 0) {
        console.error(`check:example: "${step}" failed with ${example}.`);
        return false;
      }
    }
    return true;
  } finally {
    removeCopy(copy);
  }
}

// The real path: through a link the two would differ, and the check would end without looking at anything.
if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  // Ctrl+C reaches the running step too, which then fails; staying alive lets the copy be deleted.
  process.on('SIGINT', () => {});
  try {
    const root = process.cwd();
    if (nothingToCheck(root)) {
      console.log(
        'check:example: nothing to check, this store was set up and has no example.',
      );
    } else {
      const example = pickExample(root, process.argv[2]);
      const passed = checkExample(root, example);
      if (passed) console.log(`\ncheck:example: ${example} passed.`);
      process.exitCode = passed ? 0 : 1;
    }
  } catch (error) {
    console.error(
      `check:example: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 2;
  }
}
