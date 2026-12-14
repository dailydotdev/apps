import postcss from 'postcss';
import focusVisible from './postcssFocusVisible';

const run = async (css: string, from = 'globals.css'): Promise<string> => {
  const result = await postcss([focusVisible()]).process(css, { from });

  return result.css;
};

describe('postcssFocusVisible', () => {
  it('scopes global focus-visible rules to the document and shadow roots', async () => {
    const css = await run('.btn:focus-visible, .btn:hover { outline: none; }');

    expect(css).toBe(
      ':root .btn:focus-visible, :host .btn:focus-visible, .btn:hover { outline: none; }',
    );
  });

  it('leaves CSS modules alone', async () => {
    const css = await run(
      '.btn:focus-visible { outline: none; }',
      'Button.module.css',
    );

    expect(css).toBe('.btn:focus-visible { outline: none; }');
  });
});
