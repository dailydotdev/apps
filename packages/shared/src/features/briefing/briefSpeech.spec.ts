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

  it('has nothing to say for an empty brief', () => {
    expect(getBriefSpeech('')).toEqual([]);
  });
});
