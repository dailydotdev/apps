import { getBriefSpeech } from './briefSpeech';

describe('getBriefSpeech', () => {
  it('reads headings, bullets and paragraphs in order without the sources', () => {
    const html = `
      <h2>Must know</h2>
      <ul>
        <li><strong>Big   news</strong>: it happened. <a href="https://daily.dev/posts/a">Read more</a></li>
        <li><p>Second</p></li>
      </ul>
      <p>Closing <a href="https://example.com">words</a>.</p>
      <p> </p>`;

    expect(getBriefSpeech(html)).toEqual([
      'Must know',
      'Big news: it happened.',
      'Second',
      'Closing words.',
    ]);
  });

  it('keeps nested bullets and paragraphs apart', () => {
    const html =
      '<ul><li>Outer<ul><li>Inner</li></ul></li><li><p>First.</p><p>Then<br>more.</p></li></ul>';

    expect(getBriefSpeech(html)).toEqual([
      'Outer',
      'Inner',
      'First.',
      'Then more.',
    ]);
  });

  it('leaves out what makes no sense out loud', () => {
    const html = `
      <h2>🚀 Good to know</h2>
      <p>Run <code>npm test</code>, then see https://www.github.com/dailydotdev/apps?tab=readme.</p>
      <pre><code>const a = 1;</code></pre>
      <table><tbody><tr><td><p>cell</p></td></tr></tbody></table>
      <p>👩🏽‍💻</p>
      <p>---</p>`;

    expect(getBriefSpeech(html)).toEqual([
      'Good to know',
      'Run npm test, then see github.com.',
    ]);
  });

  it('has nothing to say for an empty brief', () => {
    expect(getBriefSpeech('')).toEqual([]);
  });
});
