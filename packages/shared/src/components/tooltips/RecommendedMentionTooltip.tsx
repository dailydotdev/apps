import type { MutableRefObject, ReactElement } from 'react';
import React from 'react';
import { BaseTooltip } from './BaseTooltip';
import { RecommendedMention } from '../RecommendedMention';
import type { UserShortProfile } from '../../lib/user';
import { isTesting } from '../../lib/constants';

interface RecommendedMentionTooltipProps {
  query?: string;
  selected?: number;
  mentions?: UserShortProfile[];
  offset?: number[];
  onMentionClick?: (user: UserShortProfile) => unknown;
  onClickOutside?: () => void;
  appendTo?: () => HTMLElement;
  elementRef: MutableRefObject<HTMLElement>;
}

const EXTRA_SPACES = 26;
const PER_ITEM_HEIGHT = 64;

export function RecommendedMentionTooltip({
  query,
  mentions = [],
  selected = -1,
  offset = [0, 0],
  onMentionClick,
  appendTo,
  elementRef,
  onClickOutside,
}: RecommendedMentionTooltipProps): ReactElement | null {
  if (isTesting) {
    return null;
  }

  const [offsetX, offsetY] = offset;
  const lines = PER_ITEM_HEIGHT * mentions.length;

  return (
    <BaseTooltip
      appendTo={appendTo || globalThis?.document?.body || 'parent'}
      content={
        <RecommendedMention
          className="w-70"
          users={typeof query !== 'undefined' ? mentions : []}
          selected={selected}
          onClick={onMentionClick}
        />
      }
      offset={[offsetX, (offsetY + lines + EXTRA_SPACES) * -1]}
      onClickOutside={onClickOutside}
      interactive
      // The reference is the text field, where `aria-expanded` is not allowed.
      aria={{ expanded: false }}
      container={{
        className: 'shadow',
        paddingClassName: 'p-0',
        roundedClassName: 'rounded-16',
        bgClassName: 'bg-accent-pepper-subtlest',
      }}
      reference={elementRef}
      showArrow={false}
      placement="top-start"
      visible={typeof query !== 'undefined'}
    />
  );
}
