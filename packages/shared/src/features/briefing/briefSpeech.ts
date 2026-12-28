import { BRIEF_SOURCE_LINK_SELECTOR } from './briefBodyBlocks';

const SPOKEN_SELECTOR = 'h1, h2, h3, h4, h5, h6, li, p';
// Read out loud, these are noise: code symbol by symbol, a table without its
// columns.
const SILENT_SELECTOR = `pre, table, ${BRIEF_SOURCE_LINK_SELECTOR}`;

const toSpoken = (text: string): string =>
  text
    // A voice spells an address out; its site is enough to know what it is.
    .replace(
      /https?:\/\/(?:www\.)?([^\s/?#)\]]+)[^\s)\]]*?(?=[.,;:!?]*(?:[\s)\]]|$))/g,
      '$1',
    )
    // And it reads an emoji by its name.
    .replace(
      /(?:\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}]?\uFE0F?\u200D?)+/gu,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();

/**
 * The brief as a voice reads it: one passage per heading, bullet or paragraph,
 * without the links to the sources.
 */
export const getBriefSpeech = (contentHtml: string): string[] => {
  // A template is inert: nothing in it loads or runs.
  const template = document.createElement('template');
  template.innerHTML = contentHtml;
  template.content
    .querySelectorAll(SILENT_SELECTOR)
    .forEach((node) => node.remove());
  template.content
    .querySelectorAll('br')
    .forEach((node) => node.replaceWith(' '));

  return Array.from(template.content.querySelectorAll(SPOKEN_SELECTOR))
    .map((node) => {
      const own = node.cloneNode(true) as Element;
      // A paragraph or a list inside a bullet is a passage of its own.
      own.querySelectorAll(SPOKEN_SELECTOR).forEach((child) => child.remove());
      return toSpoken(own.textContent ?? '');
    })
    .filter((passage) => /[\p{L}\p{N}]/u.test(passage));
};
