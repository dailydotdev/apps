import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { htmlToMarkdownBasic } from '../../../lib/markdownConversion';
import { MarkdownInputRules } from './markdownInputRules';

const type = (editor: Editor, text: string) =>
  text.split('').forEach((char) => {
    if (char === '\n') {
      editor.commands.enter();
      return;
    }

    const { view } = editor;
    const { from, to } = view.state.selection;
    const isHandled = view.someProp('handleTextInput', (handler) =>
      handler(view, from, to, char, () => view.state.tr.insertText(char)),
    );
    if (!isHandled) {
      view.dispatch(view.state.tr.insertText(char, from, to));
    }
  });

describe('MarkdownInputRules blockquotes', () => {
  let editor: Editor;

  beforeEach(() => {
    editor = new Editor({
      element: document.createElement('div'),
      extensions: [StarterKit, MarkdownInputRules],
    });
  });

  afterEach(() => editor.destroy());

  it.each([
    ['on the first line only', '> one\ntwo'],
    ['on every line', '> one\n> two'],
  ])('should keep one quote when `> ` is typed %s', (_, text) => {
    type(editor, text);

    expect(htmlToMarkdownBasic(editor.getHTML())).toBe('> one\n>\n> two');
  });

  it('should leave the quote on a second Enter', () => {
    type(editor, '> one\n\ntwo');

    expect(htmlToMarkdownBasic(editor.getHTML())).toBe('> one\n\ntwo');
  });
});
