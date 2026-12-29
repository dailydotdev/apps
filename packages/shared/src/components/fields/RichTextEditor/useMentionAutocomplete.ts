import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import type { UserShortProfile } from '../../../lib/user';
import { handleRegex } from '../../../graphql/users';
import { isValidHttpUrl } from '../../../lib';
import {
  matchesMentionQuery,
  useRecommendedMentions,
} from '../../../hooks/input/useRecommendedMentions';

type EditorRange = { from: number; to: number } | null;

interface UseMentionAutocompleteProps {
  enabled: boolean;
  postId?: string;
  sourceId?: string;
  // The comment being replied to, so its author and thread rank first
  commentId?: string;
  userId?: string;
  onOffsetUpdate: (editor: Editor) => void;
  suggestions?: UserShortProfile[];
}

export function useMentionAutocomplete({
  enabled,
  postId,
  sourceId,
  commentId,
  userId,
  onOffsetUpdate,
  suggestions,
}: UseMentionAutocompleteProps) {
  const [query, setQuery] = useState<string | undefined>(undefined);
  const [selected, setSelected] = useState(0);
  const mentionRangeRef = useRef<EditorRange>(null);
  const queryRef = useRef<string | undefined>(undefined);
  const selectedRef = useRef(0);
  const mentionsRef = useRef<UserShortProfile[]>([]);

  const recommended = useRecommendedMentions({
    enabled: !suggestions,
    query,
    postId,
    sourceId,
    commentId,
  });

  const mentions = useMemo(() => {
    if (!suggestions) {
      return recommended.mentions;
    }

    if (typeof query === 'undefined') {
      return [];
    }

    return suggestions
      .filter(
        (suggestion) =>
          suggestion.id !== userId && matchesMentionQuery(suggestion, query),
      )
      .slice(0, 8);
  }, [recommended.mentions, query, suggestions, userId]);

  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  // The callbacks below are stable, read the latest loggers through a ref.
  const logRef = useRef(recommended);
  logRef.current = recommended;

  const closeMention = useCallback(
    (dismissed: boolean) => {
      if (
        dismissed &&
        !suggestions &&
        typeof queryRef.current !== 'undefined'
      ) {
        logRef.current.logDismiss();
      }

      queryRef.current = undefined;
      setQuery(undefined);
      mentionRangeRef.current = null;
    },
    [suggestions],
  );

  useEffect(() => {
    mentionsRef.current = mentions || [];
  }, [mentions]);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const updateFromEditor = useCallback(
    (editor: Editor | null) => {
      if (!editor || !enabled) {
        return;
      }

      if (!editor.state.selection.empty) {
        closeMention(true);
        return;
      }

      const { $from } = editor.state.selection;
      const parentText = $from.parent.textBetween(
        0,
        $from.parent.content.size,
        '\n',
        '\n',
      );
      const cursorOffset = $from.parentOffset;
      const textBefore = parentText.slice(0, cursorOffset);
      const wordMatch = /(?:^|\s)(\S+)$/.exec(textBefore);
      const word = wordMatch?.[1] || '';

      if (word.startsWith('@')) {
        const mention = word.slice(1);
        const isValid = mention.length === 0 || handleRegex.test(mention);
        const looksLikeUrl =
          isValidHttpUrl(word) ||
          word.startsWith('www.') ||
          /^[a-zA-Z0-9-]+\.[a-zA-Z0-9-]+/i.test(word);

        if (isValid && !looksLikeUrl && !editor.isActive('link')) {
          if (typeof queryRef.current === 'undefined') {
            onOffsetUpdate(editor);
            setSelected(0);
          }

          const from = editor.state.selection.from - word.length;
          mentionRangeRef.current = {
            from,
            to: editor.state.selection.from,
          };
          queryRef.current = mention;
          setQuery(mention);
        } else if (typeof queryRef.current !== 'undefined') {
          closeMention(true);
        }
      } else if (typeof queryRef.current !== 'undefined') {
        closeMention(true);
      }
    },
    [enabled, onOffsetUpdate, closeMention],
  );

  const applyMention = useCallback(
    (editor: Editor, mention: UserShortProfile) => {
      if (!mentionRangeRef.current) {
        return;
      }

      editor
        .chain()
        .focus()
        .insertContentAt(mentionRangeRef.current, `@${mention.username} `)
        .run();

      if (!suggestions) {
        logRef.current.logSelect(
          mention,
          mentionsRef.current.findIndex(({ id }) => id === mention.id),
        );
      }
      closeMention(false);
    },
    [suggestions, closeMention],
  );

  const clearMention = useCallback(() => closeMention(true), [closeMention]);

  return {
    query,
    mentions,
    selected,
    setSelected,
    mentionRangeRef,
    queryRef,
    mentionsRef,
    selectedRef,
    updateFromEditor,
    applyMention,
    clearMention,
  };
}
