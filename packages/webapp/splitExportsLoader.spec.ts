import { ModuleKind, transpileModule } from 'typescript';
import splitExportsLoader from './splitExportsLoader';

type Exports = Record<string, unknown>;

const external = { helper: (value: string): string => `<${value}>` };

const transform = (source: string, part?: string): string =>
  splitExportsLoader.call(
    {
      resourcePath: '/src/example.ts',
      resourceQuery: part ? `?part=${part}` : '',
    },
    source,
  );

// Runs the module as webpack would: the parts load when something imports them.
const load = (source: string) => {
  const modules = new Map<string, Exports>();
  const run = (request: string): Exports => {
    if (request === './external') {
      return external;
    }
    const loaded = modules.get(request);
    if (loaded) {
      return loaded;
    }
    const moduleExports: Exports = {};
    modules.set(request, moduleExports);
    const { outputText } = transpileModule(
      transform(source, request.split('?part=')[1]),
      { compilerOptions: { module: ModuleKind.CommonJS } },
    );
    // eslint-disable-next-line no-new-func
    new Function('exports', 'require', outputText)(moduleExports, run);
    return moduleExports;
  };

  return { exports: run('./example.ts'), parts: [...modules.keys()].slice(1) };
};

describe('splitExportsLoader', () => {
  it('gives each declaration its own module', () => {
    const { exports, parts } = load(`
      import { helper } from './external';
      export type Name = string;
      export const logo = 'logo';
      export const { width, height: tall } = { width: 1, height: 2 };
      export enum Size { Small = 'small' }
      export function wrap(value: string): string;
      export function wrap(value: string) { return helper(value); }
      export const wrapped = wrap(logo);
    `);

    expect(exports).toEqual({
      logo: 'logo',
      width: 1,
      tall: 2,
      Size: { Small: 'small' },
      wrap: expect.any(Function),
      wrapped: '<logo>',
    });
    expect(parts).toHaveLength(5);
  });

  it('imports only what a part uses', () => {
    const source = `
      import { helper } from './external';
      export const logo = 'logo';
      export const wrapped = helper(logo);
    `;

    expect(transform(source, 'logo')).not.toContain('external');
    expect(transform(source, 'wrapped')).toContain('./external');
  });

  it('keeps exported names that differ from the local ones', () => {
    const { exports } = load(`
      import { helper } from './external';
      const base = 'base';
      const other = 'other';
      export { helper, base as renamed };
      export default other;
    `);

    expect(exports).toEqual({
      helper: external.helper,
      renamed: 'base',
      default: 'other',
    });
  });

  it('keeps functions with the variable they share', () => {
    const { exports } = load(`
      let count = 0;
      export const increase = () => { count += 1; };
      export const read = () => count;
      export const unrelated = true;
    `);

    (exports.increase as () => void)();
    expect((exports.read as () => number)()).toBe(1);
  });

  it('keeps declarations that refer to each other in one module', () => {
    const { exports, parts } = load(`
      export const isEven = (n: number): boolean => n === 0 || isOdd(n - 1);
      export const isOdd = (n: number): boolean => n !== 0 && isEven(n - 1);
      export const unrelated = true;
    `);

    expect((exports.isEven as (n: number) => boolean)(4)).toBe(true);
    expect(parts).toHaveLength(2);
  });

  it('keeps a declaration with the statement that changes it', () => {
    const { exports } = load(`
      export const settings = { enabled: false };
      Object.freeze(settings);
      export const unrelated = true;
    `);

    expect(Object.isFrozen(exports.settings)).toBe(true);
  });

  it.each([
    `import './external';\nexport const a = 1;\nexport const b = 2;`,
    `window.ready = true;\nexport const a = 1;\nexport const b = 2;`,
    `const stop = start();\nexport const a = 1;\nexport const b = 2;`,
    `export const a = 1;`,
  ])('leaves a module whole when splitting could change it', (source) => {
    expect(transform(source)).toBe(source);
  });
});
