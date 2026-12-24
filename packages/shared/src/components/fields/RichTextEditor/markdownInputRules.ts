import {
  Extension,
  InputRule,
  markInputRule,
  nodeInputRule,
} from '@tiptap/core';

const linkRegex = /\[([^\]]+)\]\((?:[^)]+)\)$/;
const imageRegex = /!\[[^\]]*\]\((?:[^)]+)\)$/;
const quoteRegex = /^\s*>\s$/;

const extractUrl = (value: string): string | null => {
  const match = value.match(/\(([^)]+)\)\s*$/);
  return match?.[1]?.trim() ?? null;
};

const extractAlt = (value: string): string =>
  value.match(/^!\[([^\]]*)\]/)?.[1] ?? '';

export const MarkdownInputRules = Extension.create({
  name: 'markdownInputRules',
  // Runs before the blockquote extension's own `> ` rule.
  priority: 101,
  addInputRules() {
    const rules = [];
    const linkType = this.editor.schema.marks.link;
    const imageType = this.editor.schema.nodes.image;
    const quoteType = this.editor.schema.nodes.blockquote;

    if (linkType) {
      rules.push(
        markInputRule({
          find: linkRegex,
          type: linkType,
          getAttributes: (match) => {
            const url = extractUrl(match[0]);
            if (!url) {
              return false;
            }
            return { href: url };
          },
        }),
      );
    }

    if (imageType) {
      rules.push(
        nodeInputRule({
          find: imageRegex,
          type: imageType,
          getAttributes: (match) => {
            const url = extractUrl(match[0]);
            return {
              src: url ?? '',
              alt: extractAlt(match[0]),
            };
          },
        }),
      );
    }

    if (quoteType) {
      rules.push(
        // Typing `> ` on every line of a quote continues it instead of nesting.
        new InputRule({
          find: quoteRegex,
          handler: ({ state, range }) => {
            const { $from } = state.selection;
            if ($from.node(-1)?.type !== quoteType) {
              return null;
            }
            state.tr.delete(range.from, range.to);
            return undefined;
          },
        }),
      );
    }

    return rules;
  },
});

export default MarkdownInputRules;
