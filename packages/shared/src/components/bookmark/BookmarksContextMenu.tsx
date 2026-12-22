import type { ReactElement } from 'react';
import React from 'react';
import type { BookmarksScope } from '../../graphql/bookmarks';
import type { Post } from '../../graphql/posts';
import { usePrompt } from '../../hooks/usePrompt';
import { useRemoveAllBookmarks } from '../../hooks/bookmark/useRemoveAllBookmarks';
import { ButtonColor } from '../../styles/buttonColors';
import { ButtonSize, ButtonVariant } from '../buttons/common';
import { BookmarkIcon, MenuIcon } from '../icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuOptions,
  DropdownMenuTrigger,
} from '../dropdown/DropdownMenu';
import { Button } from '../buttons/Button';
import type { ButtonProps } from '../buttons/Button';
import type { MenuItemProps } from '../dropdown/common';

interface UseUnbookmarkAllOptionProps extends BookmarksScope {
  // Counted with the same scope and filters, so it matches what is removed
  count?: number;
  posts: Post[];
}

/** "Unbookmark all" for the view, behind a confirmation; none when it is empty. */
export const useUnbookmarkAllOption = ({
  count,
  ...props
}: UseUnbookmarkAllOptionProps): MenuItemProps | undefined => {
  const { showPrompt } = usePrompt();
  const { removeAll } = useRemoveAllBookmarks(props);

  if (!count) {
    return undefined;
  }

  return {
    label: 'Unbookmark all',
    icon: <BookmarkIcon aria-hidden />,
    action: () =>
      showPrompt({
        title:
          count === 1 ? 'Unbookmark 1 post?' : `Unbookmark all ${count} posts?`,
        description:
          'This removes every post in this view. You can’t undo this.',
        okButton: { title: 'Unbookmark all', color: ButtonColor.Ketchup },
        onConfirm: removeAll,
      }),
  };
};

interface BookmarksContextMenuProps {
  options: MenuItemProps[];
  buttonProps?: Pick<ButtonProps<'button'>, 'className' | 'size' | 'variant'>;
}

export const BookmarksContextMenu = ({
  options,
  buttonProps,
}: BookmarksContextMenuProps): ReactElement => (
  <DropdownMenu>
    <DropdownMenuTrigger tooltip={{ content: 'Options' }} asChild>
      <Button
        aria-label="Options"
        className={buttonProps?.className}
        size={buttonProps?.size ?? ButtonSize.Medium}
        variant={buttonProps?.variant ?? ButtonVariant.Secondary}
        icon={<MenuIcon />}
      />
    </DropdownMenuTrigger>
    <DropdownMenuContent>
      <DropdownMenuOptions options={options} />
    </DropdownMenuContent>
  </DropdownMenu>
);
