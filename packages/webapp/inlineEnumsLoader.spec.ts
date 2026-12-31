import { resolve } from 'path';
import { LazyModal } from '@dailydotdev/shared/src/components/modals/common/types';
import { ActionType } from '@dailydotdev/shared/src/graphql/actions';
import * as log from '@dailydotdev/shared/src/lib/log';
import { RequestKey } from '@dailydotdev/shared/src/lib/query';
import inlineEnumsLoader from './inlineEnumsLoader';

const transform = (source: string, file = 'components/Example.tsx'): string =>
  inlineEnumsLoader.call(
    { resourcePath: resolve(__dirname, file), addDependency: jest.fn() },
    source,
  );

const logImport = `import { LogEvent, Origin as LogOrigin } from '@dailydotdev/shared/src/lib/log';\n`;

describe('inlineEnumsLoader', () => {
  it('inlines every enum member with its runtime value', () => {
    Object.entries(log).forEach(([name, values]) => {
      if (name === 'purchaseTypeToTargetType') {
        return;
      }
      Object.entries(values).forEach(([key, value]) => {
        const output = transform(
          `import { ${name} } from '@dailydotdev/shared/src/lib/log';\nlog(${name}.${key});`,
        );
        expect(output).toContain(`log(${JSON.stringify(value)});`);
      });
    });
  });

  it.each([
    ['lib/query', 'RequestKey', RequestKey],
    ['graphql/actions', 'ActionType', ActionType],
    ['components/modals/common/types', 'LazyModal', LazyModal],
  ])('inlines %s', (module, name, values) => {
    const [key, value] = Object.entries(values)[0];

    expect(
      transform(
        `import { ${name} } from '@dailydotdev/shared/src/${module}';\nrun(${name}.${key});`,
      ),
    ).toContain(`run(${JSON.stringify(value)});`);
  });

  it('inlines aliased and relative imports', () => {
    expect(
      transform(`${logImport}log(LogEvent.Click, LogOrigin.Feed);`),
    ).toContain(`log("click", "feed");`);
    expect(
      transform(
        `import { TargetType } from '../../lib/log';\nlog(TargetType.Plus);`,
        '../shared/src/components/post/Example.tsx',
      ),
    ).toContain(`log("plus");`);
  });

  it('leaves type positions and type-only imports alone', () => {
    const typeOnly = `import type { LogEvent } from '@dailydotdev/shared/src/lib/log';\ntype A = LogEvent.Click;`;
    expect(transform(typeOnly)).toBe(typeOnly);
    const typePosition = `${logImport}const a: LogEvent.Click | typeof LogEvent.Click = LogEvent.Click;`;
    expect(transform(typePosition)).toContain(
      `const a: LogEvent.Click | typeof LogEvent.Click = "click";`,
    );
  });

  it('leaves names declared locally alone', () => {
    const source = `${logImport}const f = (LogEvent) => LogEvent.Click;\nlog(LogOrigin.Feed);`;
    expect(transform(source)).toContain(
      `const f = (LogEvent) => LogEvent.Click;\nlog("feed");`,
    );
  });
});
