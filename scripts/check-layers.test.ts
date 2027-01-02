import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkLayers,
  coreFilesNaming,
  type LayerMap,
  layerProblems,
  nameProblems,
  parseLayers,
  type Read,
  storeNames,
} from './check-layers.ts';

const layersFile = (over: Record<string, unknown> = {}) => ({
  layers: {
    core: ['README.md', 'layers.json', 'src/lib/'],
    theme: ['src/theme/'],
    content: ['src/content/'],
    config: ['src/store.config.ts'],
    example: ['examples/'],
  },
  storeWrites: ['README.md'],
  nameAllowed: {},
  ...over,
});

const mapWith = (over: Record<string, unknown> = {}): LayerMap =>
  parseLayers(JSON.stringify(layersFile(over)));

const withLayer = (layer: string, entries: string[]): LayerMap =>
  mapWith({ layers: { ...layersFile().layers, [layer]: entries } });

const FILES = [
  'README.md',
  'layers.json',
  'src/lib/a.ts',
  'src/theme/theme.css',
  'src/content/settings/site.yaml',
  'src/store.config.ts',
  'examples/other/src/content/settings/site.yaml',
];

const NAMES = {
  inPlace: 'Casa Uno',
  examples: new Map([['other', 'Nube']]),
};

const reading =
  (texts: Record<string, string>): Read =>
  (file) =>
    texts[file];

const namesFound = (
  file: string,
  text: string,
  map: LayerMap = mapWith(),
): string[] =>
  nameProblems(map, [file], reading({ [file]: text }), NAMES).map(
    (problem) => problem.split(' A core file')[0] as string,
  );

describe('parseLayers', () => {
  it('reads the layers and the two lists', () => {
    const map = mapWith({ nameAllowed: { 'README.md': 'why' } });
    expect(map.layers.theme).toEqual(['src/theme/']);
    expect(map.storeWrites).toEqual(['README.md']);
    expect([...map.nameAllowed]).toEqual([['README.md', 'why']]);
  });

  it.each([
    'src/*.ts',
    'src/a?.ts',
    'src/[a].ts',
    ':(exclude)src/',
    '/src/',
    '../x/',
    'src/./lib/',
    'src\\lib\\',
    '',
    7,
  ])('refuses the entry %s', (entry) => {
    expect(() => mapWith({ storeWrites: [entry] })).toThrow(
      'layers.json: storeWrites must be a list of paths from the root, with / and no wildcard.',
    );
  });

  it.each([[{ other: [] }], [{ layers: [] }], [{ nameAllowed: null }]])(
    'refuses another shape: %j',
    (over) => {
      expect(() => mapWith(over)).toThrow('and nothing else');
    },
  );

  it('refuses a layer too many or too few', () => {
    const { example: _, ...four } = layersFile().layers;
    expect(() => mapWith({ layers: four })).toThrow('the layers are core');
    expect(() =>
      mapWith({ layers: { ...layersFile().layers, more: [] } }),
    ).toThrow('the layers are core');
  });

  it('refuses an allowed name with no reason', () => {
    expect(() => mapWith({ nameAllowed: { 'README.md': ' ' } })).toThrow(
      'say under nameAllowed why for README.md',
    );
  });
});

describe('layerProblems', () => {
  it('finds nothing when each file has one layer', () => {
    expect(layerProblems(mapWith(), FILES)).toEqual([]);
  });

  it('refuses a file with no layer, also one whose name only starts as an entry', () => {
    expect(layerProblems(mapWith(), [...FILES, 'README.md.bak'])).toEqual([
      'README.md.bak: no layer. Add it, or its folder, to one layer of layers.json.',
    ]);
  });

  it('refuses a file in two layers', () => {
    const map = withLayer('theme', ['src/theme/', 'src/lib/a.ts']);
    expect(layerProblems(map, FILES)).toEqual([
      'src/lib/a.ts: listed twice in layers.json (core "src/lib/", theme "src/lib/a.ts"). Keep one.',
    ]);
  });

  it('refuses an entry that matches nothing, as a folder written without its /', () => {
    const map = withLayer('theme', ['src/theme/', 'src/gone']);
    expect(layerProblems(map, FILES)).toEqual([
      'layers.json: "src/gone" (theme) matches no tracked file. Remove it or correct the path.',
    ]);
    expect(layerProblems(withLayer('theme', ['src/theme']), FILES)).toEqual([
      'src/theme/theme.css: no layer. Add it, or its folder, to one layer of layers.json.',
      'layers.json: "src/theme" (theme) matches no tracked file. Remove it or correct the path.',
    ]);
  });

  it.each([
    ['storeWrites', { storeWrites: ['gone.md'] }, 'gone.md'],
    [
      'storeWrites',
      { storeWrites: ['src/store.config.ts'] },
      'src/store.config.ts',
    ],
    ['nameAllowed', { nameAllowed: { 'gone.md': 'why' } }, 'gone.md'],
  ])('refuses in %s what is no core file: %j', (list, over, file) => {
    expect(layerProblems(mapWith(over), FILES)).toEqual([
      `layers.json: ${list} names "${file}", which is no tracked core file. Remove it or correct the path.`,
    ]);
  });
});

describe('nameProblems', () => {
  it.each([
    'Casa Uno',
    'casa uno',
    'CASA  UNO',
    'Casa\nUno',
    'casa-uno',
    'casa_uno',
    '«Nube»',
  ])('refuses %j in a core file', (text) => {
    expect(namesFound('src/lib/a.ts', text)).toHaveLength(1);
  });

  it.each([
    'Casa Unos',
    'LaCasa Uno',
    'nubes',
    'ñube',
    'Nube2',
    'see examples/other/README.md',
  ])('allows %j', (text) => {
    expect(namesFound('src/lib/a.ts', text)).toEqual([]);
  });

  it('says the line and the name', () => {
    expect(namesFound('src/lib/a.ts', 'one\nexamples/other\nnube')).toEqual([
      'src/lib/a.ts:3: holds the store name "Nube".',
    ]);
  });

  it('reads the path of a core file as well', () => {
    expect(namesFound('src/lib/nube.ts', '')).toEqual([
      'src/lib/nube.ts (path): holds the store name "Nube".',
    ]);
  });

  it('leaves the files of a store and of an example alone', () => {
    for (const file of ['src/theme/theme.css', 'examples/other/a.ts'])
      expect(namesFound(file, 'Casa Uno and Nube')).toEqual([]);
  });

  it('lets a store name itself where it writes its names, and no example', () => {
    expect(namesFound('README.md', 'Casa Uno\nNube')).toEqual([
      'README.md:2: holds the store name "Nube".',
    ]);
    const same = { inPlace: 'Nube', examples: NAMES.examples };
    expect(
      nameProblems(
        mapWith(),
        ['README.md'],
        reading({ 'README.md': 'Nube' }),
        same,
      ),
    ).toHaveLength(1);
  });

  it('allows a file listed with its reason, and refuses a listing that is not needed', () => {
    const map = mapWith({ nameAllowed: { 'src/lib/a.ts': 'why' } });
    expect(namesFound('src/lib/a.ts', 'Nube', map)).toEqual([]);
    expect(namesFound('src/lib/a.ts', 'nothing', map)).toEqual([
      'layers.json: nameAllowed lists "src/lib/a.ts", which holds no store name. Remove the entry.',
    ]);
  });
});

describe('storeNames', () => {
  const site = (name: string) => `kind: site\nname: "${name}"\n`;

  it('reads the store in place and each example', () => {
    const names = storeNames(
      FILES,
      reading({
        'src/content/settings/site.yaml': site('Casa Uno'),
        'examples/other/src/content/settings/site.yaml': site('Nube'),
      }),
    );
    expect(names.inPlace).toBe('Casa Uno');
    expect([...names.examples]).toEqual([['other', 'Nube']]);
  });

  it.each(['', 'kind: site', 'name: " "', 'name: 7'])(
    'stops on settings with no name: %j',
    (text) => {
      expect(() =>
        storeNames([], reading({ 'src/content/settings/site.yaml': text })),
      ).toThrow('src/content/settings/site.yaml: no store name in "name".');
    },
  );
});

describe('checkLayers', () => {
  it('reads the tracked files of a checkout, and no other', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'layers-'));
    const write = (file: string, text: string): void => {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), text);
    };
    const git = (...args: string[]): void => {
      execFileSync('git', args, { cwd: root });
    };
    try {
      git('init');
      write('layers.json', JSON.stringify(layersFile({ storeWrites: [] })));
      write('README.md', 'A shop');
      write('src/lib/a.ts', 'nube');
      write('src/theme/theme.css', '');
      write('src/content/settings/site.yaml', 'name: Casa Uno');
      write('src/store.config.ts', '');
      write('examples/other/src/content/settings/site.yaml', 'name: Nube');
      write('binary.bin', '\0Nube');
      git('add', '-A');
      write('untracked.txt', 'Nube');

      const { files, problems } = checkLayers(root);

      expect(files).toBe(8);
      expect(problems.map((problem) => problem.split('. ')[0])).toEqual([
        'binary.bin: no layer',
        'src/lib/a.ts:1: holds the store name "Nube"',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
    // Several git runs: more than the default limit on a busy machine.
  }, 60_000);
});

describe('checkLayers with the example deleted', () => {
  const record = (setup: string): string =>
    JSON.stringify({
      repository: 'someone/template',
      version: '1.0.0',
      commit: '',
      setup,
      savedDataKeys: {
        CART_KEY: 'a-cart',
        ORDERS_KEY: 'a-orders',
        LEGACY_ORDER_KEY: 'a-last-order',
        THEME_KEY: 'a-theme',
      },
      exampleTexts: [],
    });
  const DEAD =
    'layers.json: "examples/" (example) matches no tracked file. Remove it or correct the path.';

  it.each([
    ['none', [DEAD], false],
    ['other', [DEAD], false],
    ['store', [], true],
    ['demo', [], true],
  ])(
    'with a record set up as %s',
    (setup, problems, noExample) => {
      const root = mkdtempSync(path.join(tmpdir(), 'layers-'));
      const write = (file: string, text: string): void => {
        mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        writeFileSync(path.join(root, file), text);
      };
      try {
        execFileSync('git', ['init'], { cwd: root });
        const layers = layersFile({ storeWrites: [] });
        write(
          'layers.json',
          JSON.stringify({
            ...layers,
            layers: {
              ...layers.layers,
              config: ['src/store.config.ts', 'template.json'],
            },
          }),
        );
        write('README.md', '');
        write('src/lib/a.ts', '');
        write('src/theme/theme.css', '');
        write('src/content/settings/site.yaml', 'name: Casa Uno');
        write('src/store.config.ts', '');
        write('template.json', record(setup));
        execFileSync('git', ['add', '-A'], { cwd: root });
        const result = checkLayers(root);
        expect([result.problems, result.noExample]).toEqual([
          problems,
          noExample,
        ]);
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
    60_000,
  );
});

describe('coreFilesNaming', () => {
  it('names the core files that hold a name, and no file that may hold it', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'layers-'));
    const write = (file: string, text: string): void => {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), text);
    };
    try {
      execFileSync('git', ['init'], { cwd: root });
      write(
        'layers.json',
        JSON.stringify(
          layersFile({ nameAllowed: { 'src/lib/allowed.ts': 'why' } }),
        ),
      );
      write('README.md', 'Nube Roja');
      write('src/lib/a.ts', 'the nube-roja key');
      write('src/lib/allowed.ts', 'Nube Roja');
      write('src/lib/nube_roja.ts', '');
      write('src/lib/other.ts', 'Nube Rojas, examples/nube');
      write('src/content/a.md', 'Nube Roja');
      execFileSync('git', ['add', '-A'], { cwd: root });
      expect(coreFilesNaming(root, 'Nube Roja')).toEqual([
        'src/lib/a.ts',
        'src/lib/nube_roja.ts',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
