import type { ReactElement } from 'react';
import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ShortcutTileProps } from './ShortcutTileView';
import { ShortcutTileView } from './ShortcutTileView';

export function ShortcutTile(props: ShortcutTileProps): ReactElement {
  const { shortcut, draggable = true } = props;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: shortcut.url, disabled: !draggable });

  return (
    <ShortcutTileView
      {...props}
      sortable={{
        dragHandleProps: { ...attributes, ...listeners },
        setNodeRef,
        style: { transform: CSS.Transform.toString(transform), transition },
        isDragging,
      }}
    />
  );
}
