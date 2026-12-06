import type { ReactElement } from 'react';
import React from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { ShortcutTile } from './ShortcutTile';
import { DRAG_ACTIVATION_DISTANCE_PX } from '../hooks/useDragClickGuard';
import type { Shortcut, ShortcutsAppearance } from '../types';

export interface SortableShortcutTilesProps {
  shortcuts: Shortcut[];
  appearance: ShortcutsAppearance;
  onEdit: (shortcut: Shortcut) => void;
  onRemove: (shortcut: Shortcut) => void;
  onDragStart: () => void;
  onDragCancel: () => void;
  onDragEnd: (event: DragEndEvent) => void;
}

export function SortableShortcutTiles({
  shortcuts,
  appearance,
  onEdit,
  onRemove,
  onDragStart,
  onDragCancel,
  onDragEnd,
}: SortableShortcutTilesProps): ReactElement {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: DRAG_ACTIVATION_DISTANCE_PX },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragCancel={onDragCancel}
      onDragEnd={onDragEnd}
    >
      <SortableContext
        items={shortcuts.map((s) => s.url)}
        strategy={horizontalListSortingStrategy}
      >
        {shortcuts.map((shortcut) => (
          <ShortcutTile
            key={shortcut.url}
            shortcut={shortcut}
            appearance={appearance}
            onEdit={onEdit}
            onRemove={onRemove}
          />
        ))}
      </SortableContext>
    </DndContext>
  );
}
