import type { ReactElement } from 'react';
import React, { useLayoutEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import type { MenuItemProps } from '../../components/dropdown/common';
import {
  DropdownMenuItem,
  DropdownMenuOptions,
} from '../../components/dropdown/DropdownMenu';
import {
  ArrowIcon,
  BlockIcon,
  MenuIcon as DotsIcon,
} from '../../components/icons';
import { MenuIcon } from '../../components/MenuIcon';
import { IconSize } from '../../components/Icon';
import { motion } from '../../components/shell/constants';
import { groupPostOptions } from './postOptionGroups';

type Level = 'root' | 'not-interested' | 'more';

const Divider = (): ReactElement => (
  <div aria-hidden className="mx-4 my-1 h-px bg-border-subtlest-tertiary" />
);

const LevelRow = ({
  icon,
  label,
  meta,
  onOpen,
}: {
  icon: ReactElement;
  label: string;
  meta?: string;
  onOpen: () => void;
}): ReactElement => (
  <DropdownMenuItem
    onSelect={(event: Event) => {
      event.preventDefault();
      onOpen();
    }}
  >
    <button
      type="button"
      role="menuitem"
      className="inline-flex flex-1 items-center gap-2"
    >
      {icon}
      <span className="min-w-0 flex-1 text-left">{label}</span>
      {meta && (
        <span className="min-w-0 max-w-[45%] truncate text-text-tertiary typo-footnote">
          {meta}
        </span>
      )}
      <ArrowIcon
        size={IconSize.Small}
        className="rotate-90 text-text-tertiary"
      />
    </button>
  </DropdownMenuItem>
);

const destructive = (option: MenuItemProps): MenuItemProps =>
  option.id === 'delete'
    ? {
        ...option,
        Wrapper: ({ children }) => (
          <span className="contents text-status-error">{children}</span>
        ),
      }
    : option;

export const PostOptionsSheet = ({
  options,
  title,
}: {
  options: MenuItemProps[];
  // Names the post when the sheet was opened by holding its card.
  title?: string;
}): ReactElement => {
  const [level, setLevel] = useState<Level>('root');
  const rootRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  const { primary, notInterested, owner, more } = groupPostOptions(options);

  // The sheet is as tall as the level on screen, not the taller of the two,
  // and the level off screen is out of the focus order and the reading order.
  useLayoutEffect(() => {
    const isRoot = level === 'root';
    const active = isRoot ? rootRef.current : subRef.current;
    const offScreen = isRoot ? subRef.current : rootRef.current;
    if (!active) {
      return undefined;
    }
    active.inert = false;
    if (offScreen) {
      offScreen.inert = true;
    }
    const measure = () => setHeight(active.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(active);
    return () => observer.disconnect();
  }, [level]);
  const sub = level === 'not-interested' ? notInterested : more;
  const subTitle = level === 'not-interested' ? 'Not interested in' : 'More';
  const firstLevel = [...primary.filter((option) => option.id !== 'report')];
  const report = primary.find((option) => option.id === 'report');

  return (
    <div
      className="overflow-hidden motion-reduce:transition-none"
      style={{
        height,
        transition: `height ${motion.snap}ms ${motion.interaction}`,
      }}
    >
      <div
        className="flex w-[200%] items-start motion-reduce:transition-none"
        style={{
          transform: level === 'root' ? 'translateX(0)' : 'translateX(-50%)',
          transition: `transform ${motion.snap}ms ${motion.interaction}`,
        }}
      >
        <div ref={rootRef} className="flex w-1/2 flex-col">
          {title && (
            <p className="mb-2 line-clamp-2 break-words px-4 pt-3 font-bold text-text-primary typo-callout">
              {title}
            </p>
          )}
          <DropdownMenuOptions options={firstLevel} />
          {notInterested.length > 0 && (
            <LevelRow
              icon={<MenuIcon Icon={BlockIcon} />}
              label="Not interested"
              onOpen={() => setLevel('not-interested')}
            />
          )}
          {report && <DropdownMenuOptions options={[report]} />}
          {owner.length > 0 && (
            <>
              <Divider />
              <DropdownMenuOptions options={owner.map(destructive)} />
            </>
          )}
          {more.length > 0 && (
            <>
              <Divider />
              <LevelRow
                icon={<MenuIcon Icon={DotsIcon} />}
                label="More"
                meta={more
                  .slice(0, 3)
                  .map((option) => option.label)
                  .join(', ')}
                onOpen={() => setLevel('more')}
              />
            </>
          )}
        </div>
        <div ref={subRef} className="flex w-1/2 flex-col">
          <DropdownMenuItem
            onSelect={(event: Event) => {
              event.preventDefault();
              setLevel('root');
            }}
            className={classNames('font-bold')}
          >
            <button
              type="button"
              role="menuitem"
              aria-label="Back"
              className="inline-flex flex-1 items-center gap-2"
            >
              <ArrowIcon size={IconSize.Small} className="-rotate-90" />
              <span>{subTitle}</span>
            </button>
          </DropdownMenuItem>
          <Divider />
          <DropdownMenuOptions options={sub} />
        </div>
      </div>
    </div>
  );
};
