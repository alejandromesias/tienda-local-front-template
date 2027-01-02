// Holds layers.json to the tree, so that a store can take the core's updates: every tracked path has one layer, every
// entry matches something, and no core file names a store. docs/store-and-core.md explains the layers.
//
// The names looked for are `name` of the settings of the store in place and of each store in examples/, as whole
// words in any case. A folder path such as examples/<folder>/ is not a name. The files of `storeWrites` may name the
// store in place, never an example: a store writes its own name there. In a store that was set up (template.json)
// with no examples/, the entries of the example layer may match nothing.
//
// Usage: node scripts/check-layers.ts (from the root of a checkout)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readTemplateRecord, wasSetUp } from '../src/lib/template-record.ts';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';

export const LAYERS = [
  'core',
  'theme',
  'content',
  'config',
  'example',
] as const;

export type Layer = (typeof LAYERS)[number];

export interface LayerMap {
  readonly layers: Readonly<Record<Layer, readonly string[]>>;
  readonly storeWrites: readonly string[];
  readonly nameAllowed: ReadonlyMap<string, string>;
}

/** The names no core file may hold, and the example folders they come from. */
export interface StoreNames {
  readonly inPlace: string;
  readonly examples: ReadonlyMap<string, string>;
}

/** The text of a tracked file, or nothing for one that is gone or not plain text. */
export type Read = (file: string) => string | undefined;

const SETTINGS = 'src/content/settings/site.yaml';
const EXAMPLE_SETTINGS = new RegExp(`^examples/([^/]+)/${SETTINGS}$`);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A list of paths as git reads them literally: a wildcard or a magic prefix would match other files there. With no
 * . or .. part either, since check-example.ts deletes these paths and must stay inside its copy.
 */
function paths(value: unknown, where: string): string[] {
  if (
    !Array.isArray(value) ||
    !value.every(
      (entry): entry is string =>
        typeof entry === 'string' &&
        /^[^:/*?[\\][^*?[\\]*$/.test(entry) &&
        !entry.split('/').some((part) => part === '.' || part === '..'),
    )
  ) {
    throw new Error(
      `layers.json: ${where} must be a list of paths from the root, with / and no wildcard.`,
    );
  }
  return value;
}

export function parseLayers(json: string): LayerMap {
  const map: unknown = JSON.parse(json);
  const known = ['//', 'layers', 'storeWrites', 'nameAllowed'];
  if (
    !isRecord(map) ||
    !Object.keys(map).every((key) => known.includes(key)) ||
    !isRecord(map.layers) ||
    !isRecord(map.nameAllowed)
  ) {
    throw new Error(
      'layers.json: it holds "layers", "storeWrites" and "nameAllowed", and nothing else.',
    );
  }
  const { layers, nameAllowed, storeWrites } = map;
  if (Object.keys(layers).toSorted().join() !== LAYERS.toSorted().join()) {
    throw new Error(`layers.json: the layers are ${LAYERS.join(', ')}.`);
  }
  const allowed = new Map<string, string>();
  for (const [file, reason] of Object.entries(nameAllowed)) {
    if (typeof reason !== 'string' || reason.trim() === '') {
      throw new Error(`layers.json: say under nameAllowed why for ${file}.`);
    }
    allowed.set(file, reason);
  }
  return {
    layers: Object.fromEntries(
      LAYERS.map((layer) => [layer, paths(layers[layer], layer)]),
    ) as Record<Layer, string[]>,
    storeWrites: paths(storeWrites, 'storeWrites'),
    nameAllowed: allowed,
  };
}

/** As git reads a pathspec with no wildcard: a folder (written with its /) holds its files, a file is itself. */
const covers = (entry: string, file: string): boolean =>
  entry.endsWith('/') ? file.startsWith(entry) : file === entry;

/** Each entry of the map that holds the file, with its layer. */
const entriesOf = (map: LayerMap, file: string) =>
  LAYERS.flatMap((layer) =>
    map.layers[layer]
      .filter((entry) => covers(entry, file))
      .map((entry) => ({ layer, entry })),
  );

export function layerProblems(
  map: LayerMap,
  files: readonly string[],
  { noExample = false } = {},
): string[] {
  const untidy = files.flatMap((file) => {
    const found = entriesOf(map, file);
    if (found.length === 1) return [];
    if (found.length === 0) {
      return [
        `${file}: no layer. Add it, or its folder, to one layer of layers.json.`,
      ];
    }
    const where = found.map(({ layer, entry }) => `${layer} "${entry}"`);
    return [
      `${file}: listed twice in layers.json (${where.join(', ')}). Keep one.`,
    ];
  });
  const dead = LAYERS.filter(
    (layer) => !(noExample && layer === 'example'),
  ).flatMap((layer) =>
    map.layers[layer]
      .filter((entry) => !files.some((file) => covers(entry, file)))
      .map(
        (entry) =>
          `layers.json: "${entry}" (${layer}) matches no tracked file. Remove it or correct the path.`,
      ),
  );
  const isCore = (file: string): boolean =>
    files.includes(file) &&
    entriesOf(map, file).some(({ layer }) => layer === 'core');
  const strays = [
    ...map.storeWrites.map((file) => ['storeWrites', file] as const),
    ...[...map.nameAllowed.keys()].map(
      (file) => ['nameAllowed', file] as const,
    ),
  ]
    .filter(([, file]) => !isCore(file))
    .map(
      ([list, file]) =>
        `layers.json: ${list} names "${file}", which is no tracked core file. Remove it or correct the path.`,
    );
  return [...untidy, ...dead, ...strays];
}

function nameIn(file: string, read: Read): string {
  const settings: unknown = load(read(file) ?? '');
  const name = isRecord(settings) ? settings.name : undefined;
  if (typeof name !== 'string' || name.trim() === '') {
    throw new Error(`${file}: no store name in "name".`);
  }
  return name.trim();
}

export function storeNames(files: readonly string[], read: Read): StoreNames {
  return {
    inPlace: nameIn(SETTINGS, read),
    examples: new Map(
      files.flatMap((file) => {
        const folder = EXAMPLE_SETTINGS.exec(file)?.[1];
        return folder ? [[folder, nameIn(file, read)] as const] : [];
      }),
    ),
  };
}

/** The name as whole words, in any case, with any space, hyphen or underscore between its words. */
function wholeName(name: string): RegExp {
  const words = name
    .split(/[\s_-]+/)
    .map((word) => word.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&'));
  return new RegExp(
    `(?<![\\p{L}\\p{N}])${words.join('[\\s_-]+')}(?![\\p{L}\\p{N}])`,
    'giu',
  );
}

/** Where a text holds one of the names: the name and the line of each. */
function mentions(
  text: string,
  names: readonly string[],
  folders: Iterable<string>,
): { name: string; line: number }[] {
  // The folder path of an example is how a text may point at it; blanked, so that the lines keep their numbers.
  let rest = text;
  for (const folder of folders) {
    const folderPath = `examples/${folder}`;
    rest = rest.replaceAll(folderPath, ' '.repeat(folderPath.length));
  }
  return names.flatMap((name) =>
    [...rest.matchAll(wholeName(name))].map((found) => ({
      name,
      line: rest.slice(0, found.index).split('\n').length,
    })),
  );
}

export function nameProblems(
  map: LayerMap,
  files: readonly string[],
  read: Read,
  { inPlace, examples }: StoreNames,
): string[] {
  const all = [...new Set([inPlace, ...examples.values()])];
  const ofExamples = [...new Set(examples.values())];
  const used = new Set<string>();
  const found = files
    .filter((file) =>
      entriesOf(map, file).some(({ layer }) => layer === 'core'),
    )
    .flatMap((file) => {
      const names = map.storeWrites.includes(file) ? ofExamples : all;
      const inPath = mentions(file, names, examples.keys()).map(({ name }) => ({
        place: `${file} (path)`,
        name,
      }));
      const inText = mentions(read(file) ?? '', names, examples.keys()).map(
        ({ name, line }) => ({ place: `${file}:${line}`, name }),
      );
      const both = [...inPath, ...inText];
      if (both.length > 0 && map.nameAllowed.has(file)) {
        used.add(file);
        return [];
      }
      return both.map(
        ({ place, name }) =>
          `${place}: holds the store name "${name}". A core file names no store: write "the example store" or a folder path (examples/<folder>/), or list the file under nameAllowed in layers.json with the reason.`,
      );
    });
  const unused = [...map.nameAllowed.keys()]
    .filter((file) => files.includes(file) && !used.has(file))
    .map(
      (file) =>
        `layers.json: nameAllowed lists "${file}", which holds no store name. Remove the entry.`,
    );
  return [...found, ...unused];
}

/** The tracked files of the checkout at `root`, how to read one, and its layers. */
function checkout(root: string): {
  files: string[];
  read: Read;
  map: LayerMap;
} {
  const files = execFileSync('git', ['ls-files', '-z'], {
    cwd: root,
    maxBuffer: 64 * 1024 * 1024,
  })
    .toString()
    .split('\0')
    .filter((file) => file !== '');
  const read: Read = (file) => {
    const full = path.join(root, file);
    if (!existsSync(full) || !statSync(full).isFile()) return undefined;
    const text = readFileSync(full, 'utf8');
    return text.includes('\0') ? undefined : text;
  };
  const map = parseLayers(readFileSync(path.join(root, 'layers.json'), 'utf8'));
  return { files, read, map };
}

/**
 * The core files the check would refuse for holding `name`, were it the store's and the examples gone, as the setup
 * leaves a store. It names them before it writes. The files of `storeWrites` and `nameAllowed` may hold it.
 */
export function coreFilesNaming(root: string, name: string): string[] {
  const { files, read, map } = checkout(root);
  return files.filter(
    (file) =>
      entriesOf(map, file).some(({ layer }) => layer === 'core') &&
      !map.storeWrites.includes(file) &&
      !map.nameAllowed.has(file) &&
      [file, read(file) ?? ''].some(
        (text) => mentions(text, [name], []).length > 0,
      ),
  );
}

/**
 * Every problem of the checkout at `root`, how many tracked files it holds, and whether it is a store with its example
 * deleted, whose example layer is then not checked.
 */
export function checkLayers(root: string): {
  files: number;
  problems: string[];
  noExample: boolean;
} {
  const { files, read, map } = checkout(root);
  const noExample =
    wasSetUp(readTemplateRecord(root)) &&
    !files.some((file) =>
      map.layers.example.some((entry) => covers(entry, file)),
    );
  return {
    files: files.length,
    noExample,
    problems: [
      ...layerProblems(map, files, { noExample }),
      ...nameProblems(map, files, read, storeNames(files, read)),
    ],
  };
}

// The real path: through a link the two would differ, and the check would end without looking at anything.
if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  try {
    const { files, problems, noExample } = checkLayers(process.cwd());
    for (const problem of problems) console.error(problem);
    if (noExample) {
      console.log('layers: no example store, as this store was set up.');
    }
    console.log(
      `layers: ${files} tracked files, ${problems.length} problem(s)`,
    );
    process.exitCode = problems.length === 0 ? 0 : 1;
  } catch (error) {
    console.error(
      `layers: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 2;
  }
}
