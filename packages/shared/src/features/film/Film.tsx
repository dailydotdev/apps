import type { MouseEvent, ReactElement, ReactNode } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import { useQueryClient } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../components/buttons/Button';
import { CardAction } from '../../components/buttons/CardAction';
import { AdSlot } from '../../components/cards/ad/common/AdSlot';
import { Drawer } from '../../components/drawers/Drawer';
import { HamburgerIcon } from '../../components/icons/Hamburger';
import { PlayIcon } from '../../components/icons/Play';
import { RootPortal } from '../../components/tooltips/Portal';
import { RelativeTime } from '../../components/utilities/RelativeTime';
import { useLaptopLayout } from '../../hooks/layout/useLaptopLayout';
import { useIsPhoneNow } from '../../hooks/useViewSize';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { useIsLightTheme } from '../../hooks/utils/useThemedAsset';
import { AdActions } from '../../lib/ads';
import { getPostPath } from '../../lib/links';
import type { Origin } from '../../lib/log';
import { LogEvent } from '../../lib/log';
import { updatePostCache } from '../../lib/query';
import { playHaptic } from '../../lib/nativeBridge';
import { useMobileAppFooterContext } from '../getApp/contexts/MobileAppFooterContext';
import { mobileAppFooterFloor } from '../getApp/mobileAppFooter';
import { useAdLabel } from '../monetization/useAdLabel';
import { viewabilityLogExtra } from '../monetization/viewability';
import { getBody, getShortTitle, getSource } from './content';
import { FilmActions } from './FilmActions';
import { Headline } from './Headline';
import { List } from './List';
import { OpenPost } from './OpenPost';
import { PostSheet } from './PostSheet';
import { AdButtons, AdTracking } from './PlayingAd';
import { countLeft, start } from './playlist';
import type { Progress } from './playlist';
import { createReel } from './reel';
import { Segments } from './Segments';
import { getEndId, isEndId, isStoryId } from './types';
import type { FilmPart, SceneId, UpdateFilmPost } from './types';
import { useFilmAds } from './useFilmAds';
import type { FilmInput } from './useFilmLog';
import { useFilmLog } from './useFilmLog';
import { useFilmTop } from './useFilmTop';
import { usePlayer } from './usePlayer';
import { useSwipe } from './useSwipe';
import { useWords } from './useWords';
import styles from './film.module.css';

export interface FilmProps {
  /** What it's a film of, for a screen reader. */
  title: string;
  parts: FilmPart[];
  /** The name of the feed in the logs, and what it's remembered by. */
  feedName: string;
  origin: Origin;
  /** A story to open right away. */
  startId?: SceneId;
  /** Changes a post where the stories came from, after a vote or a bookmark. */
  onUpdatePost: UpdateFilmPost;
  /** There is no film on this device after all. */
  onFail: () => void;
  /** On top of the picture, on a phone. */
  tabs?: ReactNode;
  /** Above the list. */
  listHeader?: ReactNode;
}

/** How much of the picture goes back, from the left. */
const backSide = 1 / 3;

const controls = 'a, button, input, textarea, select, [contenteditable]';

const isControl = (target: EventTarget | null): boolean =>
  target instanceof Element && !!target.closest(controls);

const isLayerOpen = (): boolean =>
  !!document.querySelector('.ReactModal__Overlay, [aria-modal="true"]');

/** Where somebody was in every film, for when they come back from a post. */
const lastProgress = new Map<string, Progress>();

const findProgress = (
  parts: FilmPart[],
  feedName: string,
  startId?: SceneId,
): Progress => {
  const findPart = (id?: SceneId) =>
    parts.findIndex(({ stories }) => stories.some((story) => story.id === id));
  const last = lastProgress.get(feedName);
  const startPart = findPart(startId);
  const lastPart = findPart(last?.id);

  if (startId && startPart >= 0) {
    return { part: startPart, id: startId, isReading: true, seen: [] };
  }
  if (last && lastPart >= 0) {
    return { ...last, part: lastPart };
  }

  return start(parts.map(({ stories }) => stories.map(({ id }) => id)));
};

/** Under the progress of the film. */
export const filmClassName = styles.film;

export const filmTabsClassName =
  'absolute inset-x-0 top-0 z-1 flex items-center pt-3';

const grow = 'flex-1 tablet:min-w-40 tablet:flex-none';

/** Any list of posts as a film, with the list next to it. */
export const Film = ({
  title,
  parts,
  feedName,
  origin,
  startId,
  onUpdatePost,
  onFail,
  tabs,
  listHeader,
}: FilmProps): ReactElement => {
  const client = useQueryClient();
  const filmRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isListOpen, setIsListOpen] = useState(false);
  const [isPostOpen, setIsPostOpen] = useState(false);
  const [progress, setProgress] = useState(() =>
    findProgress(parts, feedName, startId),
  );
  const isReduced = usePrefersReducedMotion();
  const isLaptop = useLaptopLayout();
  const isPhone = useIsPhoneNow();
  const isLight = useIsLightTheme();
  const { hideAdvertiser } = useAdLabel();
  const top = useFilmTop(filmRef);
  const { title: appFooterTitle } = useMobileAppFooterContext();

  const { playlist, ads } = useFilmAds(
    parts.map(({ stories }) => stories.map(({ id }) => id)),
    progress,
    feedName,
  );
  const [reel] = useState(createReel);
  parts.forEach(({ stories, ending }, part) => {
    stories.forEach((item) => reel.stories.set(item.id, item));
    reel.endings.set(getEndId(part), ending);
  });
  ads.forEach((item, slot) => reel.ads.set(slot, item));

  const player = usePlayer(canvasRef, {
    reel,
    playlist,
    progress,
    onProgress: setProgress,
    isReduced,
    getIsCovered: isLayerOpen,
    pictured: isLaptop || isListOpen ? playlist.flat() : [],
    onFail,
  });
  const { canvasKey, onFrame, read } = player;
  const { id, part, seen } = progress;
  const story = reel.stories.get(id);
  const ad = reel.ads.get(id);
  const isEnd = isEndId(id);
  const isOpen = !!story && progress.isReading;
  const left = countLeft(playlist, progress);
  const { logStory, logAd, logMove, getExtra } = useFilmLog({
    feedName,
    origin,
    reel,
    id,
    part,
    seen,
  });
  useWords(stageRef, onFrame, isLaptop);

  useEffect(() => {
    if (isEnd) {
      lastProgress.delete(feedName);
    } else if (story) {
      lastProgress.set(feedName, progress);
    }
  }, [feedName, isEnd, progress, story]);

  // Without motion there is no film, only its stories, one at a time.
  useEffect(() => {
    if (isReduced && isStoryId(id) && !progress.isReading) {
      read();
    }
  }, [id, isReduced, progress.isReading, read]);

  const move = (direction: 'next' | 'previous', input: FilmInput) => {
    logMove(direction, input);
    (direction === 'next' ? player.goOn : player.goBack)();
  };
  const readMore = (at?: { x: number; y: number }) => {
    if (story) {
      logStory(LogEvent.ExpandTldr, story);
      read(at);
    }
  };
  const press = (input: FilmInput, at?: { x: number; y: number }) => {
    if (story && !isOpen) {
      readMore(at);
    } else if (story && !isReduced) {
      player.resume();
    } else if (!isEnd) {
      move('next', input);
    }
  };

  useSwipe(stageRef, (direction) => {
    if (direction === 'next' && isEnd) {
      return;
    }
    playHaptic();
    move(direction, 'swipe');
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const { key, target } = event;
      const isTyping =
        target instanceof Element &&
        !!target.closest('input, textarea, select, [contenteditable]');
      const actions: Record<string, (() => void) | undefined> = {
        ArrowRight: () => !isEnd && move('next', 'keyboard'),
        ArrowLeft: () => move('previous', 'keyboard'),
        ' ': isControl(target) ? undefined : () => press('keyboard'),
      };
      const act = actions[key];
      const hasModifier = event.metaKey || event.ctrlKey || event.altKey;

      if (act && !hasModifier && !isTyping && !isLayerOpen()) {
        event.preventDefault();
        act();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const onClick = (event: MouseEvent<HTMLElement>) => {
    const { target, currentTarget, clientX, clientY } = event;

    if (isControl(target) || window.getSelection()?.toString()) {
      return;
    }
    const isWords =
      target instanceof Element && !!target.closest('[data-words]');

    // On a phone the sides of the picture turn the page, and the words open.
    if (isLaptop || isOpen || isWords) {
      press('click', { x: clientX, y: clientY });
      return;
    }
    const { left: edge, width } = currentTarget.getBoundingClientRect();

    if (clientX - edge < width * backSide) {
      move('previous', 'click');
    } else if (!isEnd) {
      move('next', 'click');
    }
  };
  // On a phone the post comes up over the film, and a link to it stays a link.
  const openSheet = (event: MouseEvent) => {
    if (isPhone && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      event.preventDefault();
      setIsPostOpen(true);
    }
  };
  const updatePost: UpdateFilmPost = (postId, update) => {
    onUpdatePost(postId, update);
    updatePostCache(client, postId, update);
  };
  const promoted = (company: string) =>
    hideAdvertiser ? 'Ad' : `Promoted by ${company}`;

  const list = (
    <List
      player={player}
      progress={progress}
      parts={parts.map((item, index) => ({
        title: item.title,
        ids: playlist[index],
      }))}
      getTitle={(row) => {
        const rowStory = reel.stories.get(row);

        return rowStory
          ? getShortTitle(rowStory)
          : promoted(reel.ads.get(row)?.company ?? '');
      }}
      onPick={(row, rowPart) => {
        logMove('jump', 'list');
        player.jumpTo(row, rowPart);
        setIsListOpen(false);
      }}
      header={listHeader}
      className={isLaptop ? undefined : '!px-1'}
    />
  );
  // On a phone the buttons wait until somebody reads.
  const isOneRow = !!story && !isLaptop;
  const source = story && getSource(story);
  // The picture has the phone to itself until then.
  const hasSource = isLaptop || isOpen;
  const body = story && getBody(story);
  const nextPart = parts[part + 1];
  const more = (
    <button
      type="button"
      data-then={0}
      aria-label="Read more"
      onClick={() => readMore()}
      className={classNames(
        'pointer-events-auto font-bold text-text-primary opacity-0 typo-callout',
        body ? 'absolute bottom-0 right-0' : 'inline-block',
        isOpen && 'invisible',
      )}
    >
      more
    </button>
  );

  const overlay = (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col pb-4 laptop:bottom-auto laptop:top-0 laptop:px-12 laptop:pt-10">
      <div
        data-reading={isOpen ? '' : undefined}
        data-words={story ? '' : undefined}
        className={classNames(
          styles.words,
          'px-4 laptop:px-0',
          story && 'pointer-events-auto laptop:pointer-events-none',
          isOpen &&
            'max-h-[max(50dvh,calc(100dvh-14rem))] touch-pan-y select-text overflow-y-auto overscroll-contain laptop:max-h-none laptop:overflow-visible',
        )}
      >
        <Headline
          key={id}
          beat={reel.getBeat(id)}
          onFrame={onFrame}
          isWide={isLaptop}
          end={isOneRow && !body && more}
          className="typo-title1 laptop:max-w-[52rem] laptop:typo-mega3 laptopXL:max-w-[60rem] laptopXL:typo-mega2"
        />
        {!!body && (
          <div
            key={`${id}-body`}
            data-then={isLaptop ? undefined : 0}
            className={classNames(
              styles.fold,
              !isLaptop && [styles.teaser, 'opacity-0'],
              isOpen && styles.open,
            )}
          >
            <div
              className="relative min-h-0 overflow-hidden typo-callout laptop:typo-body"
              aria-hidden={isLaptop && !isOpen}
            >
              <p
                data-calm="left"
                data-fold={isLaptop ? '' : undefined}
                className="pointer-events-auto overflow-hidden pt-2 [text-wrap:pretty] laptop:max-w-[42rem] laptop:pt-3 laptopXL:max-w-[45rem]"
              >
                {body}
              </p>
              {!isLaptop && more}
            </div>
          </div>
        )}
        {(!!story || !!ad) && (
          <div
            key={`${id}-voice`}
            // It's an ad from the first moment, before its first word.
            data-then={ad ? -9 : 0.12}
            className={classNames(styles.voice, 'mt-4 opacity-0')}
          >
            <div data-calm="left" className="pointer-events-auto laptop:w-fit">
              {story && (
                <div className="flex min-w-0 items-center gap-2 text-text-tertiary typo-callout">
                  {hasSource && (
                    <img
                      src={source?.image}
                      alt=""
                      className="size-6 rounded-full"
                    />
                  )}
                  {/* The time wraps out of sight before the name is cut. */}
                  <div className="flex h-5 min-w-0 flex-1 shrink flex-wrap gap-x-2 overflow-hidden tablet:flex-none">
                    {hasSource && (
                      <span className="min-w-0 max-w-full truncate text-text-secondary">
                        {source?.name}
                      </span>
                    )}
                    <RelativeTime
                      dateTime={story.at}
                      maxHoursAgo={72}
                      className="whitespace-nowrap"
                    />
                  </div>
                  <FilmActions
                    post={story.post}
                    origin={origin}
                    logExtra={getExtra(story)}
                    onUpdatePost={updatePost}
                    onComments={(event) => {
                      logStory(LogEvent.CommentsClick, story);
                      openSheet(event);
                    }}
                    className="-mr-2 tablet:ml-3 tablet:mr-0"
                  />
                </div>
              )}
              {ad && (
                <div className="flex items-center gap-3 font-bold typo-callout">
                  {!!ad.logo && (
                    <img
                      src={ad.logo}
                      alt=""
                      className="size-10 rounded-12 object-cover"
                    />
                  )}
                  {promoted(ad.company)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      <div
        key={story ? 'story' : id}
        data-then={ad || isEnd ? 0.3 : undefined}
        className={classNames(
          isOneRow && [styles.fold, isOpen && styles.open],
          !story && 'opacity-0',
        )}
      >
        {(!isOneRow || isOpen) && (
          <div className="min-h-0 overflow-hidden pt-4 laptop:overflow-visible laptop:pt-6">
            <div className={classNames(styles.buttons, 'px-4 laptop:px-0')}>
              <div
                data-calm="left"
                className="pointer-events-auto flex w-full items-center gap-2 tablet:w-fit"
              >
                {story && (
                  <>
                    <Button
                      variant={ButtonVariant.Primary}
                      size={ButtonSize.Large}
                      icon={
                        isOpen ? (
                          <PlayIcon
                            secondary
                            className="[&_path]:fill-text-primary"
                          />
                        ) : undefined
                      }
                      onClick={() => press('button')}
                      className={grow}
                    >
                      {isOpen ? 'Continue' : 'Read more'}
                    </Button>
                    {isOpen && (
                      <OpenPost
                        path={getPostPath(story.post)}
                        onClick={(event) => {
                          logStory(LogEvent.Click, story);
                          openSheet(event);
                        }}
                      />
                    )}
                  </>
                )}
                {ad && (
                  <AdButtons
                    ad={ad}
                    onClickAd={() => logAd(AdActions.Click, ad.ad)}
                    onSkip={() => move('next', 'button')}
                  />
                )}
                {isEnd && (
                  <Button
                    variant={ButtonVariant.Primary}
                    size={ButtonSize.Large}
                    onClick={() => {
                      logMove('restart', 'button');
                      player.restart(nextPart ? part + 1 : 0);
                    }}
                    className={grow}
                  >
                    {nextPart ? nextPart.action : 'Play again'}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div
      ref={filmRef}
      style={{
        height: `calc(100dvh - ${top ?? 0}px - var(--film-floor))`,
      }}
      className={classNames(
        // On a phone it goes on under the bar, and the words end above it. The
        // page is as tall as the screen without the browser's own bars, because
        // those only slide away on a page that scrolls.
        filmClassName,
        'relative mb-[calc(100lvh-100dvh-var(--shell-bottom,0px))] flex min-h-[28rem] w-full overflow-hidden bg-background-default text-text-primary tablet:mb-0 tablet:[--film-floor:var(--sponsor-strip-height,0px)] laptop:min-h-[36rem] laptop:rounded-b-16 laptop:[--film-floor:calc(0.875rem+var(--sponsor-strip-height,0px))]',
        appFooterTitle ? mobileAppFooterFloor : '[--film-floor:0px]',
        // The film is always dark.
        isLight && 'invert',
        top === undefined && 'invisible',
      )}
    >
      {isLaptop && (
        <aside className="flex min-h-0 w-80 flex-col pt-2 laptopL:w-[22rem]">
          {list}
        </aside>
      )}
      {/* The keyboard does the same, and so do the buttons. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <section
        ref={stageRef}
        data-own-swipe
        aria-label={title}
        onClick={onClick}
        className={classNames(
          'relative mb-[var(--shell-bottom,0px)] min-w-0 flex-1 shrink touch-pan-y select-none [-webkit-tap-highlight-color:transparent] tablet:mb-0 laptop:touch-auto',
          !isEnd && 'cursor-pointer',
        )}
      >
        <canvas
          key={canvasKey}
          ref={canvasRef}
          aria-hidden
          className="absolute inset-0 size-full"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-20 bg-gradient-to-r from-background-default to-transparent laptop:block"
        />
        {ad?.isPlain && (
          <img
            key={`${id}-image`}
            data-then={-9}
            src={ad.image}
            alt=""
            className="pointer-events-none absolute inset-x-0 bottom-[16.5rem] top-16 h-[calc(100%-20.5rem)] w-full object-contain laptop:bottom-6 laptop:top-[16.5rem] laptop:h-[calc(100%-18rem)] laptop:px-20"
          />
        )}
        {ad ? (
          <AdSlot key={id} ad={ad.ad}>
            {(slotProps) => (
              <div {...slotProps} className="absolute inset-0">
                <AdTracking
                  ad={ad}
                  isFirstTime={!seen.includes(id)}
                  onViewable={(data) =>
                    logAd(AdActions.Viewable, ad.ad, viewabilityLogExtra(data))
                  }
                />
                {overlay}
              </div>
            )}
          </AdSlot>
        ) : (
          overlay
        )}
      </section>
      {!isLaptop && (
        <div className={filmTabsClassName}>
          <Segments ids={playlist[part]} current={id} onFrame={onFrame} />
          <div className={classNames(styles.tabs, 'min-w-0 flex-1 shrink')}>
            {tabs}
          </div>
          <CardAction
            icon={<HamburgerIcon />}
            label={`${left} left, open the list`}
            onClick={() => setIsListOpen(true)}
            className="mx-2"
          />
        </div>
      )}
      {!isLaptop && (
        <RootPortal>
          <Drawer isOpen={isListOpen} onClose={() => setIsListOpen(false)}>
            {list}
          </Drawer>
        </RootPortal>
      )}
      {isPhone && story && (isOpen || isPostOpen) && (
        <PostSheet
          key={id}
          post={story.post}
          isOpen={isPostOpen}
          onClose={() => setIsPostOpen(false)}
          onUpdatePost={onUpdatePost}
        />
      )}
    </div>
  );
};
