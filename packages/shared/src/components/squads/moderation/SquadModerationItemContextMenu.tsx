import type { ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { EditIcon, MenuIcon, TrashIcon } from '../../icons';
import { usePrompt } from '../../../hooks/usePrompt';
import { ButtonSize, ButtonVariant } from '../../buttons/common';
import type { SourcePostModeration } from '../../../graphql/squads';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuOptions,
  DropdownMenuTrigger,
} from '../../dropdown/DropdownMenu';
import { Button } from '../../buttons/Button';
import type { MenuItemProps } from '../../dropdown/common';

interface SquadModerationItemContextMenuProps extends Pick<
  SourcePostModeration,
  'id'
> {
  onDelete: (id: string) => void;
  canEdit?: boolean;
}

export const SquadModerationItemContextMenu = ({
  id,
  onDelete,
  canEdit = true,
}: SquadModerationItemContextMenuProps): ReactElement => {
  const { showPrompt } = usePrompt();
  const router = useRouter();

  const handleDelete = async () => {
    const confirm = await showPrompt({
      title: 'Delete post',
      description: 'Are you sure you want to delete this post?',
    });

    if (confirm) {
      onDelete(id);
    }
  };

  const options: MenuItemProps[] = [
    {
      label: 'Delete post',
      action: handleDelete,
      icon: <TrashIcon aria-hidden />,
    },
  ];

  if (canEdit) {
    options.unshift({
      label: 'Edit post',
      action: () => router.push(`/posts/${id}/edit?moderation=true`),
      icon: <EditIcon aria-hidden />,
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={ButtonVariant.Tertiary}
          className="z-1 my-0"
          icon={<MenuIcon />}
          aria-label="Options"
          size={ButtonSize.Small}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuOptions options={options} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
