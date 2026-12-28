import { BRIEF_SOURCE_LINK_SELECTOR } from './briefBodyBlocks';

const SPOKEN_SELECTOR = 'h1, h2, h3, h4, li, p';

/**
 * The brief as a voice reads it: one passage per heading, bullet or paragraph,
 * without the links to the sources.
 */
export const getBriefSpeech = (contentHtml: string): string[] => {
  // A template is inert: nothing in it loads or runs.
  const template = document.createElement('template');
  template.innerHTML = contentHtml;
  template.content
    .querySelectorAll(BRIEF_SOURCE_LINK_SELECTOR)
    .forEach((link) => link.remove());

  return (
    Array.from(template.content.querySelectorAll(SPOKEN_SELECTOR))
      // A paragraph inside a bullet is read with the bullet.
      .filter((node) => !node.parentElement?.closest(SPOKEN_SELECTOR))
      .map((node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
  );
};
