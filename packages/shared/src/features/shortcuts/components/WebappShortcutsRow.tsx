import type { ComponentType, ReactElement } from 'react';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import classNames from 'classnames';
import type { DragEndEvent } from '@dnd-kit/core';
import { useSettingsContext } from '../../../contexts/SettingsContext';
import { useLogContext } from '../../../contexts/LogContext';
import { LogEvent, ShortcutsSourceType, TargetType } from '../../../lib/log';
import { ShortcutTileView } from './ShortcutTileView';
import { AddShortcutTile } from './AddShortcutTile';
import type { SortableShortcutTilesProps } from './SortableShortcutTiles';
import { useDragClickGuard } from '../hooks/useDragClickGuard';
import { DEFAULT_SHORTCUTS_APPEARANCE } from '../types';
import type { ShortcutsAppearance } from '../types';
import { useManualShortcutsRow } from '../hooks/useManualShortcutsRow';
import {
  cancelIdleCallback,
  requestIdleCallback,
} from '../../../lib/idleCallback';
import { retryImport } from '../../../lib/lazyComponent';

const loadSortableTiles = () =>
  retryImport(
    () =>
      import(
        /* webpackChunkName: "sortableShortcutTiles" */ './SortableShortcutTiles'
      ),
  ).then((mod) => mod.SortableShortcutTiles);

const SORTABLE_TILES_IDLE_TIMEOUT_MS = 2000;

interface WebappShortcutsRowProps {
  className?: string;
}

// Shares `ShortcutTile` / `useShortcutsManager` with the extension hub so
// edits and reorders stay in sync. Auto mode is ignored — we don't have
// topSites permission on the webapp and live browser history doesn't
// translate across devices anyway.
export function WebappShortcutsRow({
  className,
}: WebappShortcutsRowProps): ReactElement | null {
  const { flags, showTopSites } = useSettingsContext();
  const { logEvent } = useLogContext();
  const manualRow = useManualShortcutsRow();
  const { shortcuts } = manualRow;

  const enabled = flags?.showShortcutsOnWebapp ?? false;
  const appearance: ShortcutsAppearance =
    flags?.shortcutsAppearance ?? DEFAULT_SHORTCUTS_APPEARANCE;

  const loggedRef = useRef(false);
  useEffect(() => {
    if (loggedRef.current) {
      return;
    }
    if (!enabled || !showTopSites || shortcuts.length === 0) {
      return;
    }
    loggedRef.current = true;
    logEvent({
      event_name: LogEvent.Impression,
      target_type: TargetType.Shortcuts,
      extra: JSON.stringify({
        source: ShortcutsSourceType.Custom,
        surface: 'webapp',
      }),
    });
  }, [enabled, showTopSites, shortcuts.length, logEvent]);

  const isVisible =
    enabled && showTopSites && (shortcuts.length > 0 || manualRow.canAdd);
  // Drag and drop (dnd-kit) is a chunk of its own: the tiles paint without it
  // and become sortable once the browser is idle, or as soon as the pointer,
  // a touch or focus reaches the row. If it never loads, they still open and edit,
  // they just don't reorder.
  const rowRef = useRef<HTMLDivElement>(null);
  const isMountedRef = useRef(false);
  const isLoadingTilesRef = useRef(false);
  const focusedLabelRef = useRef<string | null>(null);
  const [SortableTiles, setSortableTiles] =
    useState<ComponentType<SortableShortcutTilesProps>>();

  const loadTiles = useCallback(() => {
    if (isLoadingTilesRef.current) {
      return;
    }

    isLoadingTilesRef.current = true;
    loadSortableTiles()
      .then((component) => {
        if (!isMountedRef.current) {
          return;
        }

        // The sortable tiles replace the static ones, so the focused tile
        // has to be focused again once they mount.
        const { activeElement } = document;
        focusedLabelRef.current =
          activeElement && rowRef.current?.contains(activeElement)
            ? activeElement.getAttribute('aria-label')
            : null;
        setSortableTiles(() => component);
      })
      .catch(() => {
        isLoadingTilesRef.current = false;
      });
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isVisible || SortableTiles) {
      return undefined;
    }

    const handle = requestIdleCallback(loadTiles, {
      timeout: SORTABLE_TILES_IDLE_TIMEOUT_MS,
    });
    return () => cancelIdleCallback(handle);
  }, [isVisible, SortableTiles, loadTiles]);

  useLayoutEffect(() => {
    const label = focusedLabelRef.current;
    if (!SortableTiles || !label) {
      return;
    }

    focusedLabelRef.current = null;
    Array.from(rowRef.current?.querySelectorAll('[aria-label]') ?? [])
      .find((element) => element.getAttribute('aria-label') === label)
      ?.closest<HTMLElement>('a, button')
      ?.focus({ preventScroll: true });
  }, [SortableTiles]);

  // Same drag-guard plumbing as `ShortcutLinksHub` — see that file for the
  // full rationale on post-drag click + native URL-drag suppression.
  const { armGuard: armDragSuppression, onClickCapture: suppressClickCapture } =
    useDragClickGuard();

  const suppressNativeDragCapture = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const handleDragEnd = (event: DragEndEvent) => {
    armDragSuppression();
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }
    manualRow.reorderShortcuts(active.id as string, over.id as string);
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div
      ref={rowRef}
      role="toolbar"
      aria-label="Shortcuts"
      onPointerEnter={SortableTiles ? undefined : loadTiles}
      onFocus={SortableTiles ? undefined : loadTiles}
      onTouchStart={SortableTiles ? undefined : loadTiles}
      onClickCapture={suppressClickCapture}
      onAuxClickCapture={suppressClickCapture}
      onDragStartCapture={suppressNativeDragCapture}
      {...manualRow.dropHandlers}
      className={classNames(
        'hidden flex-wrap items-center mobileXL:flex',
        appearance === 'tile' && 'items-start gap-x-1 gap-y-2',
        appearance === 'icon' && 'gap-1',
        appearance === 'chip' && 'gap-1',
        'rounded-12 transition-[box-shadow,background-color] duration-150 motion-reduce:transition-none',
        manualRow.isDropTarget &&
          'bg-overlay-float-cabbage ring-2 ring-accent-cabbage-default ring-offset-4 ring-offset-background-default',
        className,
      )}
    >
      {SortableTiles ? (
        <SortableTiles
          shortcuts={shortcuts}
          appearance={appearance}
          onEdit={manualRow.onEdit}
          onRemove={manualRow.onRemove}
          onDragStart={armDragSuppression}
          onDragCancel={armDragSuppression}
          onDragEnd={handleDragEnd}
        />
      ) : (
        shortcuts.map((shortcut) => (
          <ShortcutTileView
            key={shortcut.url}
            shortcut={shortcut}
            appearance={appearance}
            onEdit={manualRow.onEdit}
            onRemove={manualRow.onRemove}
          />
        ))
      )}
      {manualRow.canAdd && (
        <AddShortcutTile
          appearance={appearance}
          onClick={manualRow.onAdd}
          acceptsDroppedUrl={manualRow.canAdd}
          isDropActive={manualRow.isDropTarget}
        />
      )}
    </div>
  );
}
