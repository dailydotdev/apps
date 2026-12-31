import { htmlToMarkdownBasic, markdownToHtmlBasic } from './markdownConversion';

describe('markdownConversion', () => {
  it('should convert markdown heading and inline styles to html', () => {
    const html = markdownToHtmlBasic('# Hello `world` **bold**');

    expect(html).toContain(
      '<h1>Hello <code>world</code> <strong>bold</strong></h1>',
    );
  });

  it('should convert strikethrough markdown to html', () => {
    const html = markdownToHtmlBasic('~~gone~~');

    expect(html).toBe('<p><s>gone</s></p>');
  });

  it('should not treat intraword underscores as italic', () => {
    expect(markdownToHtmlBasic('@nick_go_flinks well done')).toBe(
      '<p>@nick_go_flinks well done</p>',
    );
    expect(markdownToHtmlBasic('rename snake_case_name')).toBe(
      '<p>rename snake_case_name</p>',
    );
  });

  it('should still convert underscore italic at word boundaries', () => {
    expect(markdownToHtmlBasic('an _italic_ word, (_this_) too')).toBe(
      '<p>an <em>italic</em> word, (<em>this</em>) too</p>',
    );
    expect(markdownToHtmlBasic('**_both_**')).toBe(
      '<p><strong><em>both</em></strong></p>',
    );
  });

  it('should not apply emphasis inside inline code', () => {
    expect(markdownToHtmlBasic('`**kwargs and **args` and `_x_`')).toBe(
      '<p><code>**kwargs and **args</code> and <code>_x_</code></p>',
    );
    expect(markdownToHtmlBasic('**use `a*b*c` here**')).toBe(
      '<p><strong>use <code>a*b*c</code> here</strong></p>',
    );
  });

  it('should not treat whitespace-wrapped asterisks as emphasis', () => {
    const markdown = 'price is 5 * 2 * 3 and a ** b ** c';

    expect(markdownToHtmlBasic(markdown)).toBe(`<p>${markdown}</p>`);
    expect(htmlToMarkdownBasic(markdownToHtmlBasic(markdown))).toBe(markdown);
  });

  it('should keep mentions with underscores intact in a round-trip', () => {
    const markdown = '@nick_go_flinks well i merge';

    expect(htmlToMarkdownBasic(markdownToHtmlBasic(markdown))).toBe(markdown);
  });

  it('should convert fenced code blocks to html', () => {
    const html = markdownToHtmlBasic('```js\nconst a = 1;\n```');

    expect(html).toContain('<pre><code>const a = 1;</code></pre>');
  });

  it('should convert html heading and list to markdown', () => {
    const markdown = htmlToMarkdownBasic(
      '<h2>Title</h2><ul><li>One</li><li>Two</li></ul>',
    );

    expect(markdown).toBe('## Title\n\n- One\n- Two');
  });

  it('should convert html code block to fenced markdown', () => {
    const markdown = htmlToMarkdownBasic(
      '<pre><code>const a = 1;</code></pre>',
    );

    expect(markdown).toBe('```\nconst a = 1;\n```');
  });

  it('should convert html strikethrough to markdown', () => {
    const markdown = htmlToMarkdownBasic('<p><s>gone</s></p>');

    expect(markdown).toBe('~~gone~~');
  });

  it('should preserve images while converting html and markdown', () => {
    const html = '<img src="https://daily.dev/image.png" alt="Preview" />';

    const markdown = htmlToMarkdownBasic(html);

    expect(markdown).toBe('![Preview](https://daily.dev/image.png)');

    const convertedHtml = markdownToHtmlBasic(markdown);

    expect(convertedHtml).toBe(
      '<img src="https://daily.dev/image.png" alt="Preview" />',
    );
  });

  it('should keep standalone image in markdown round-trip', () => {
    const initialMarkdown = '![Preview](https://daily.dev/image.png)';
    const html = markdownToHtmlBasic(initialMarkdown);

    expect(html).toBe(
      '<img src="https://daily.dev/image.png" alt="Preview" />',
    );

    const markdown = htmlToMarkdownBasic(html);

    expect(markdown).toBe(initialMarkdown);
  });

  it('should handle image between paragraphs', () => {
    const md = 'hello\n\n![img](https://daily.dev/a.png)\n\nworld';
    const html = markdownToHtmlBasic(md);

    expect(html).toBe(
      '<p>hello</p><img src="https://daily.dev/a.png" alt="img" /><p>world</p>',
    );
  });

  it('should keep inline image within paragraph', () => {
    const md = 'text ![img](https://daily.dev/a.png) more';
    const html = markdownToHtmlBasic(md);

    expect(html).toBe(
      '<p>text <img src="https://daily.dev/a.png" alt="img" /> more</p>',
    );
  });

  it('should not parse underscore characters inside image url attributes', () => {
    const markdown =
      '![Block words feature](https://media.daily.dev/image/upload/s--A9t0KF3Y--/f_auto/v1741689017/ugc/content_b24c703e-ca99-4feb-b19b-349a502afa66)';
    const html = markdownToHtmlBasic(markdown);

    expect(html).toBe(
      '<img src="https://media.daily.dev/image/upload/s--A9t0KF3Y--/f_auto/v1741689017/ugc/content_b24c703e-ca99-4feb-b19b-349a502afa66" alt="Block words feature" />',
    );
    expect(html).not.toContain('<em>');
  });

  it('should preserve bold text across line breaks', () => {
    const markdown = htmlToMarkdownBasic(
      '<p><strong>line1<br>line2</strong></p>',
    );

    expect(markdown).toBe('**line1**\n**line2**');
  });

  it('should preserve italic text across line breaks', () => {
    const markdown = htmlToMarkdownBasic('<p><em>line1<br>line2</em></p>');

    expect(markdown).toBe('_line1_\n_line2_');
  });

  it('should preserve nested formatting across line breaks', () => {
    const markdown = htmlToMarkdownBasic(
      '<p><strong><em>line1<br>line2</em></strong></p>',
    );

    expect(markdown).toBe('**_line1_**\n**_line2_**');
  });

  it('should keep surrounding whitespace outside of formatting markers', () => {
    const markdown = htmlToMarkdownBasic(
      '<p>an <em>italic </em>and<strong> bold</strong><s> strike </s>text</p>',
    );

    expect(markdown).toBe('an _italic_ and **bold** ~~strike~~ text');
  });

  it('should not wrap whitespace-only formatting in markers', () => {
    const markdown = htmlToMarkdownBasic('<p>a<em> </em>b</p>');

    expect(markdown).toBe('a b');
  });

  it('should use asterisks for italic text inside a word', () => {
    const markdown = htmlToMarkdownBasic(
      '<p>un<em>believ</em>able and <em>it</em>s</p>',
    );

    expect(markdown).toBe('un*believ*able and *it*s');
  });

  it('should keep simple bold in markdown round-trip', () => {
    const initialMarkdown = '**bold**';
    const html = markdownToHtmlBasic(initialMarkdown);
    const markdown = htmlToMarkdownBasic(html);

    expect(markdown).toBe(initialMarkdown);
  });

  it('should keep standard paragraph spacing in markdown round-trip', () => {
    const initialMarkdown = 'first paragraph\n\nsecond paragraph';
    const html = markdownToHtmlBasic(initialMarkdown);
    const markdown = htmlToMarkdownBasic(html);

    expect(markdown).toBe(initialMarkdown);
  });

  it('should preserve extra blank lines in markdown round-trip', () => {
    const initialMarkdown = 'first paragraph\n\n\nsecond paragraph';
    const html = markdownToHtmlBasic(initialMarkdown);
    const markdown = htmlToMarkdownBasic(html);

    expect(markdown).toBe(initialMarkdown);
  });

  it('should convert empty paragraphs into preserved blank lines', () => {
    const markdown = htmlToMarkdownBasic('<p>first</p><p></p><p>second</p>');

    expect(markdown).toBe('first\n\n\nsecond');
  });

  it('should trim leading and trailing whitespace around converted markdown', () => {
    const markdown = htmlToMarkdownBasic('  <p>first</p><p>second</p>  ');

    expect(markdown).toBe('first\n\nsecond');
  });

  it('should keep paragraph text that matches internal marker-like content', () => {
    const markdown = htmlToMarkdownBasic(
      '<p>__EMPTY_PARAGRAPH__</p><p>next</p>',
    );

    expect(markdown).toBe('__EMPTY_PARAGRAPH__\n\nnext');
  });

  it('should render video markdown as a video element', () => {
    const html = markdownToHtmlBasic(
      '![Bar chart race](https://daily-now-res.cloudinary.com/video/upload/v1/race.webm)',
    );

    expect(html).toBe(
      '<video src="https://daily-now-res.cloudinary.com/video/upload/v1/race.webm" controls preload="metadata" aria-label="Bar chart race"><source src="https://daily-now-res.cloudinary.com/video/upload/v1/race.webm" type="video/webm" /></video>',
    );
  });

  it('should keep video in markdown round-trip', () => {
    const initialMarkdown =
      '![Bar chart race](https://daily-now-res.cloudinary.com/video/upload/v1/race.webm)';
    const html = markdownToHtmlBasic(initialMarkdown);
    const markdown = htmlToMarkdownBasic(html);

    expect(markdown).toBe(initialMarkdown);
  });

  it('should keep serializing videos rendered without a source child', () => {
    const markdown = htmlToMarkdownBasic(
      '<video src="https://daily.dev/clip.mp4" controls aria-label="Clip"></video>',
    );

    expect(markdown).toBe('![Clip](https://daily.dev/clip.mp4)');
  });

  it('should keep consecutive quoted lines in one blockquote', () => {
    const html = markdownToHtmlBasic('> line one\n> line two');

    expect(html).toBe(
      '<blockquote><p>line one</p><p>line two</p></blockquote>',
    );
    expect(htmlToMarkdownBasic(html)).toBe('> line one\n>\n> line two');
  });

  it.each([
    ['separate quotes', '> first\n\n> second'],
    ['text around a quote', 'before\n\n> quote\n\nafter'],
    [
      'formatting in a quote',
      '> **bold** [link](https://daily.dev)\n>\n> - a\n> - b',
    ],
    ['nested quotes', '> outer\n>\n> > inner'],
    ['a code block with a leading >', '```\n> not a quote\n```'],
  ])('should keep %s in markdown round-trip', (_, markdown) => {
    expect(htmlToMarkdownBasic(markdownToHtmlBasic(markdown))).toBe(markdown);
  });
});
