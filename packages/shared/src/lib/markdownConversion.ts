import { getVideoMimeType, isVideoUrl } from './video';

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const escapeAttribute = (value: string): string =>
  value.replace(/"/g, '&quot;');

const normalizeText = (value: string): string => value.replace(/\u00a0/g, ' ');

const codePlaceholderRegex = /\uE000(\d+)\uE001/g;

const applyInlineTextFormatting = (value: string): string => {
  // Code spans are literal, so pull them out before applying emphasis.
  const codeSpans: string[] = [];
  let result = value.replace(/`([^`]+)`/g, (_, code: string) => {
    codeSpans.push(code);
    return `\uE000${codeSpans.length - 1}\uE001`;
  });

  // Delimiters must hug the text they wrap (CommonMark flanking), so
  // "5 * 2 * 3" or "a ** b" stay plain text.
  result = result.replace(/\*\*(?!\s)(.+?)(?<!\s)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/~~(?!\s)(.+?)(?<!\s)~~/g, '<s>$1</s>');
  result = result.replace(/\*(?![*\s])([^*]*[^*\s])\*(?!\*)/g, '<em>$1</em>');
  // Underscore emphasis can't start or end inside a word (CommonMark), so
  // usernames and identifiers like @nick_go_flinks or snake_case stay intact.
  result = result.replace(
    /(^|[^\p{L}\p{N}_])_(?!\s)(.+?)(?<!\s)_(?![\p{L}\p{N}_])/gu,
    '$1<em>$2</em>',
  );

  return result.replace(codePlaceholderRegex, (match, index: string) => {
    const code = codeSpans[Number(index)];

    return code === undefined ? match : `<code>${code}</code>`;
  });
};

const inlineMarkdownToHtml = (value: string): string => {
  let result = escapeHtml(value);

  result = result.replace(
    /!\[([^\]]*)\]\(([^)]+)\)/g,
    (_, alt: string, url: string) => {
      const src = escapeAttribute(url);
      if (isVideoUrl(url)) {
        const type = getVideoMimeType(url);
        const source = `<source src="${src}"${
          type ? ` type="${type}"` : ''
        } />`;
        return `<video src="${src}" controls preload="metadata" aria-label="${alt}">${source}</video>`;
      }
      return `<img src="${src}" alt="${alt}" />`;
    },
  );

  result = result.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_, label: string, url: string) =>
      `<a href="${escapeAttribute(url)}">${label}</a>`,
  );

  return result
    .split(/(<[^>]+>)/g)
    .map((part) =>
      part.startsWith('<') ? part : applyInlineTextFormatting(part),
    )
    .join('');
};

/**
 * Converts markdown to HTML using basic markdown syntax.
 * Supports headings, lists (ordered/unordered), blockquotes, code blocks,
 * inline code, bold, italic, links, and images.
 *
 * @param markdown - The markdown string to convert
 * @returns HTML string representation of the markdown
 *
 * @example
 * markdownToHtmlBasic('**bold** and _italic_')
 * // Returns: '<p><strong>bold</strong> and <em>italic</em></p>'
 */
export const markdownToHtmlBasic = (markdown: string): string => {
  if (!markdown) {
    return '';
  }

  const lines = markdown.split(/\r?\n/);
  const htmlParts: string[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let listItems: string[] = [];
  let quoteLines: string[] = [];
  let isInCodeBlock = false;
  let codeBlockLines: string[] = [];
  let hasRenderedBlock = false;
  let pendingBlankLines = 0;

  const flushList = () => {
    if (!listType || listItems.length === 0) {
      listType = null;
      listItems = [];
      return;
    }

    htmlParts.push(`<${listType}>${listItems.join('')}</${listType}>`);
    hasRenderedBlock = true;
    listType = null;
    listItems = [];
  };

  const flushPendingEmptyParagraphs = () => {
    if (!hasRenderedBlock || pendingBlankLines === 0) {
      return;
    }

    for (let i = 1; i < pendingBlankLines; i += 1) {
      htmlParts.push('<p></p>');
    }

    pendingBlankLines = 0;
  };

  const flushQuote = () => {
    if (quoteLines.length === 0) {
      return;
    }

    const content = markdownToHtmlBasic(quoteLines.join('\n')) || '<p></p>';
    htmlParts.push(`<blockquote>${content}</blockquote>`);
    hasRenderedBlock = true;
    quoteLines = [];
  };

  lines.forEach((line) => {
    const trimmed = line.trim();

    if (!isInCodeBlock && trimmed.startsWith('>')) {
      if (quoteLines.length === 0) {
        flushList();
        flushPendingEmptyParagraphs();
      }
      quoteLines.push(trimmed.replace(/^> ?/, ''));
      return;
    }

    flushQuote();

    if (trimmed.startsWith('```')) {
      if (isInCodeBlock) {
        flushPendingEmptyParagraphs();
        const codeContent = escapeHtml(codeBlockLines.join('\n'));
        htmlParts.push(`<pre><code>${codeContent}</code></pre>`);
        codeBlockLines = [];
        isInCodeBlock = false;
        hasRenderedBlock = true;
      } else {
        flushList();
        flushPendingEmptyParagraphs();
        isInCodeBlock = true;
      }
      return;
    }

    if (isInCodeBlock) {
      codeBlockLines.push(line);
      return;
    }

    const unorderedMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    const orderedMatch = /^(\d+)\.\s+(.+)$/.exec(trimmed);
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(trimmed);

    if (unorderedMatch) {
      if (listType !== 'ul') {
        flushList();
        flushPendingEmptyParagraphs();
        listType = 'ul';
      }
      listItems.push(`<li>${inlineMarkdownToHtml(unorderedMatch[1])}</li>`);
      return;
    }

    if (orderedMatch) {
      if (listType !== 'ol') {
        flushList();
        flushPendingEmptyParagraphs();
        listType = 'ol';
      }
      listItems.push(`<li>${inlineMarkdownToHtml(orderedMatch[2])}</li>`);
      return;
    }

    if (headingMatch) {
      flushList();
      flushPendingEmptyParagraphs();
      const level = headingMatch[1].length;
      htmlParts.push(
        `<h${level}>${inlineMarkdownToHtml(headingMatch[2])}</h${level}>`,
      );
      hasRenderedBlock = true;
      return;
    }

    if (!trimmed) {
      flushList();
      if (hasRenderedBlock) {
        pendingBlankLines += 1;
      }
      return;
    }

    if (/^!\[[^\]]*\]\([^)]+\)$/.test(trimmed)) {
      flushList();
      flushPendingEmptyParagraphs();
      htmlParts.push(inlineMarkdownToHtml(trimmed));
      hasRenderedBlock = true;
      return;
    }

    flushList();
    flushPendingEmptyParagraphs();
    htmlParts.push(`<p>${inlineMarkdownToHtml(line)}</p>`);
    hasRenderedBlock = true;
  });

  if (isInCodeBlock) {
    const codeContent = escapeHtml(codeBlockLines.join('\n'));
    htmlParts.push(`<pre><code>${codeContent}</code></pre>`);
    codeBlockLines = [];
    isInCodeBlock = false;
  }

  flushList();
  flushQuote();

  return htmlParts.join('');
};

type InlineMarker = '**' | '*' | '_' | '~~';

const wordCharRegex = /[\p{L}\p{N}]/u;

const isWordChar = (value: string | undefined): boolean =>
  !!value && wordCharRegex.test(value);

const isItalicElement = (node: Node): node is Element =>
  node instanceof Element && ['em', 'i'].includes(node.tagName.toLowerCase());

const wrapLines = (value: string, marker: InlineMarker): string =>
  value
    .split('\n')
    .map((line) => {
      const content = line.trim();

      if (!content) {
        return line;
      }

      const leading = line.slice(0, line.indexOf(content));
      const trailing = line.slice(leading.length + content.length);

      return `${leading}${marker}${content}${marker}${trailing}`;
    })
    .join('\n');

// Mutually recursive functions for inline serialization
function serializeChildren(node: Element): string {
  const children = Array.from(node.childNodes);
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  const parts = children.map((child) => serializeInline(child));

  return parts
    .map((part, index) => {
      const child = children[index];
      const isIntraword =
        (isWordChar(parts[index - 1]?.slice(-1)) && !/^\s/.test(part)) ||
        (isWordChar(parts[index + 1]?.charAt(0)) && !/\s$/.test(part));

      if (!isItalicElement(child) || !isIntraword) {
        return part;
      }

      return wrapLines(serializeChildren(child), '*');
    })
    .join('');
}

function serializeInline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return normalizeText(node.textContent || '');
  }

  if (!(node instanceof Element)) {
    return '';
  }

  const tagName = node.tagName.toLowerCase();

  switch (tagName) {
    case 'strong':
    case 'b':
      return wrapLines(serializeChildren(node), '**');
    case 'em':
    case 'i':
      return wrapLines(serializeChildren(node), '_');
    case 's':
    case 'del':
    case 'strike':
      return wrapLines(serializeChildren(node), '~~');
    case 'a': {
      const href = node.getAttribute('href') || '';
      const label = serializeChildren(node) || href;
      return `[${label}](${href})`;
    }
    case 'code':
      return `\`${serializeChildren(node)}\``;
    case 'br':
      return '\n';
    case 'img': {
      const src = node.getAttribute('src') || '';
      const alt = node.getAttribute('alt') || '';
      return `![${alt}](${src})`;
    }
    case 'video': {
      const source = node.querySelector('source');
      const src = node.getAttribute('src') || source?.getAttribute('src') || '';
      const alt = node.getAttribute('aria-label') || '';
      return `![${alt}](${src})`;
    }
    case 'p':
      return serializeChildren(node).trim();
    case 'li':
      return serializeChildren(node).trim();
    default:
      return serializeChildren(node);
  }
}

const serializeList = (node: Element, ordered: boolean): string => {
  const items = Array.from(node.children).filter(
    (child) => child.tagName.toLowerCase() === 'li',
  );

  return items
    .map((item, index) => {
      const prefix = ordered ? `${index + 1}.` : '-';
      const content = serializeInline(item).trim();
      return `${prefix} ${content}`.trim();
    })
    .join('\n');
};

const serializeBlocks = (parent: Element): string => {
  const blocks = Array.from(parent.childNodes)
    .map((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const normalized = normalizeText(node.textContent || '').trim();
        return normalized || null;
      }

      if (!(node instanceof Element)) {
        return null;
      }

      const tagName = node.tagName.toLowerCase();

      switch (tagName) {
        case 'p': {
          const content = serializeChildren(node).trim();
          return content;
        }
        case 'pre': {
          const code = node.textContent ?? '';
          return `\`\`\`\n${normalizeText(code).trim()}\n\`\`\``;
        }
        case 'h1':
          return `# ${serializeChildren(node).trim()}`;
        case 'h2':
          return `## ${serializeChildren(node).trim()}`;
        case 'h3':
          return `### ${serializeChildren(node).trim()}`;
        case 'h4':
          return `#### ${serializeChildren(node).trim()}`;
        case 'h5':
          return `##### ${serializeChildren(node).trim()}`;
        case 'h6':
          return `###### ${serializeChildren(node).trim()}`;
        case 'blockquote':
          return serializeBlocks(node)
            .split('\n')
            .map((line) => (line ? `> ${line}` : '>'))
            .join('\n');
        case 'ul':
          return serializeList(node, false);
        case 'ol':
          return serializeList(node, true);
        case 'img':
        case 'video':
          return serializeInline(node).trim();
        default:
          return serializeChildren(node).trim();
      }
    })
    .filter((block): block is string => block !== null);

  return blocks
    .join('\n\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
};

/**
 * Converts HTML to markdown using basic markdown syntax.
 * Supports headings, lists (ordered/unordered), blockquotes, code blocks,
 * inline code, bold, italic, links, and images.
 *
 * @param html - The HTML string to convert
 * @returns Markdown string representation of the HTML
 *
 * @example
 * htmlToMarkdownBasic('<p><strong>bold</strong> and <em>italic</em></p>')
 * // Returns: '**bold** and _italic_'
 */
export const htmlToMarkdownBasic = (html: string): string => {
  if (!html) {
    return '';
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  return serializeBlocks(doc.body);
};

export default markdownToHtmlBasic;
