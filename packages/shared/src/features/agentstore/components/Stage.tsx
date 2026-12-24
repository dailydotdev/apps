import type { CSSProperties, ReactElement, ReactNode } from 'react';
import React, { useEffect, useRef, useState } from 'react';
import classNames from 'classnames';
import type { AgentstoreAgent, AgentstoreCategoryId } from '../graphql';
import type { AgentstoreCategory } from '../lib';
import { agentstoreCategories, getAgentTone, getAssetUrl } from '../lib';
import styles from './agentstore.module.css';

// The lit stage behind a page's headline. On the front page its color and its
// things belong to one category, and both change with the word.

export type SceneId = AgentstoreCategoryId | 'start';

interface Scene {
  /** The two lights, left and right. */
  lights: [string, string];
  /** Big left, big right, small left, small right. */
  things: [string, string, string, string];
}

const accent = (name: string) => `var(--theme-accent-${name}-default)`;

export const scenes: Record<SceneId, Scene> = {
  marketing: {
    lights: [accent('bacon'), accent('cabbage')],
    things: ['rocket', 'megaphone', 'hearts', 'chart'],
  },
  games: {
    lights: [accent('cabbage'), accent('onion')],
    things: ['goblin', 'chest', 'gamepad', 'potion'],
  },
  video: {
    lights: [accent('bun'), accent('cheese')],
    things: ['camera', 'microphone', 'play', 'clapper'],
  },
  apps: {
    lights: [accent('water'), accent('blueCheese')],
    things: ['phone', 'browser', 'card', 'globe'],
  },
  engineering: {
    lights: [accent('avocado'), accent('onion')],
    things: ['robot', 'terminal', 'bug', 'gears'],
  },
  design: {
    lights: [accent('bacon'), accent('bun')],
    things: ['paint', 'pen', 'swatches', 'shapes'],
  },
  product: {
    lights: [accent('blueCheese'), accent('water')],
    things: ['bulb', 'map', 'magnifier', 'notes'],
  },
  start: {
    lights: [accent('cabbage'), accent('water')],
    things: ['goblin', 'rocket', 'pen', 'hearts'],
  },
};

/** Where each thing stands, and how far it moves with the pointer. */
const spots = [
  {
    className:
      'left-[calc(50%-8.5rem)] top-3 size-32 laptop:left-3 laptop:top-5 laptop:size-44 laptopL:left-[2%] laptopL:top-14 laptopL:size-64 laptopXL:left-[4%]',
    depth: 22,
    tilt: -6,
  },
  {
    className:
      'right-[calc(50%-8.5rem)] top-5 size-32 laptop:right-3 laptop:top-6 laptop:size-44 laptopL:right-[2%] laptopL:top-16 laptopL:size-64 laptopXL:right-[4%]',
    depth: -22,
    tilt: 6,
  },
  {
    className:
      'hidden laptopL:block left-6 top-[20.5rem] size-28 laptopXL:left-[14%] laptopXL:top-[19rem] laptopXL:size-32',
    depth: 44,
    tilt: 8,
  },
  {
    className:
      'hidden laptopL:block right-6 top-[20.5rem] size-28 laptopXL:right-[14%] laptopXL:top-[19rem] laptopXL:size-32',
    depth: -44,
    tilt: -8,
  },
];

/** The two big ones, small enough to stand beside a narrow page. */
const besides = [
  'hidden laptopL:block left-4 top-6 size-40 laptopXL:left-[8%] laptopXL:size-52',
  'hidden laptopL:block right-4 top-6 size-40 laptopXL:right-[8%] laptopXL:size-52',
];

const thingsShown = { all: 4, big: 2, beside: 2, none: 0 };

/** A scene lights the page: its colors on the walls, its things around you. */
export const Stage = ({
  scene,
  isTurning,
  show = 'all',
  className,
  children,
}: {
  scene: SceneId;
  /** The scene will change: every category waits in the wings. */
  isTurning?: boolean;
  /** All four things, the two big ones, or those two beside a narrow page. */
  show?: keyof typeof thingsShown;
  className?: string;
  children: ReactNode;
}): ReactElement => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [left, right] = scenes[scene].lights;
  const cast: SceneId[] = isTurning
    ? agentstoreCategories.map(({ id }) => id)
    : [scene];

  return (
    <div
      ref={stageRef}
      className={classNames(styles.stage, 'relative isolate', className)}
      style={{ '--stage-left': left, '--stage-right': right } as CSSProperties}
      onPointerMove={({ clientX, clientY }) => {
        const area = stageRef.current?.getBoundingClientRect();
        if (!area) {
          return;
        }
        const x = (clientX - area.left) / area.width - 0.5;
        const y = Math.min((clientY - area.top) / 480, 1) - 0.5;
        stageRef.current?.style.setProperty('--pointer-x', `${x.toFixed(3)}px`);
        stageRef.current?.style.setProperty('--pointer-y', `${y.toFixed(3)}px`);
      }}
    >
      <div aria-hidden className="absolute inset-0 -z-1 overflow-hidden">
        <div
          className={classNames(
            styles.lights,
            'absolute inset-x-0 top-0 h-[56rem]',
          )}
        />
        {cast.flatMap((id) =>
          scenes[id].things.slice(0, thingsShown[show]).map((thing, index) => (
            <span
              key={thing}
              className={classNames(
                'absolute',
                show === 'beside' ? besides[index] : spots[index].className,
              )}
            >
              <span
                className={classNames(styles.depth, 'block size-full')}
                style={{ '--thing-depth': spots[index].depth } as CSSProperties}
              >
                <span
                  className={classNames(styles.bob, 'block size-full')}
                  style={{ animationDelay: `${index * -1.7}s` }}
                >
                  <img
                    src={getAssetUrl(`objects/${thing}.webp`)}
                    alt=""
                    data-on={id === scene}
                    className={classNames(
                      styles.thing,
                      'block size-full object-contain drop-shadow-2xl',
                    )}
                    style={
                      {
                        '--thing-tilt': `${spots[index].tilt}deg`,
                        '--thing-wait': `${120 + index * 70}ms`,
                      } as CSSProperties
                    }
                  />
                </span>
              </span>
            </span>
          )),
        )}
      </div>
      {children}
    </div>
  );
};

/** The light an Agent's picture throws on the page around it. */
export const Glow = ({
  agent,
  from = 'top',
  className,
  children,
}: {
  agent: Pick<AgentstoreAgent, 'color'>;
  /** Where the picture is: at the top or beside this. */
  from?: 'top' | 'side';
  className?: string;
  children: ReactNode;
}): ReactElement => (
  <div
    className={classNames('relative isolate', className)}
    style={
      {
        ...getAgentTone(agent),
        '--stage-left': 'oklch(from var(--agent-tone) 0.58 0.2 h)',
        '--stage-right': `color-mix(in oklch, oklch(from var(--agent-tone) 0.58 0.2 h), ${accent(
          'cabbage',
        )})`,
      } as CSSProperties
    }
  >
    <div aria-hidden className="absolute inset-0 -z-1 overflow-hidden">
      <div
        className={classNames(
          'absolute inset-x-0 top-0',
          from === 'top'
            ? [styles.wash, 'h-[60rem]']
            : [styles.washSide, 'h-full'],
        )}
      />
    </div>
    {children}
  </div>
);

// Every category in the store, starting with the one builders miss most.
const turns = [...agentstoreCategories].sort(
  (a, b) => Number(b.id === 'marketing') - Number(a.id === 'marketing'),
);

const TURN_MS = 3000;

/** The category the headline is on. */
export const useTurningCategory = (): AgentstoreCategory => {
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const timer = window.setInterval(
      () => setTurn((current) => current + 1),
      TURN_MS,
    );

    return () => window.clearInterval(timer);
  }, []);

  return turns[turn % turns.length];
};

/** The job has a line of its own, so nothing moves when it changes. */
export const Headline = ({
  category,
}: {
  category: AgentstoreCategory;
}): ReactElement => (
  <h1 className="text-center font-black typo-title1 tablet:typo-mega1 laptopL:typo-giga2">
    <span className="sr-only">
      Make your AI great at{' '}
      {agentstoreCategories.map(({ skill }) => skill).join(', ')}
    </span>
    <span aria-hidden className="block">
      Make your AI great at
    </span>
    <span
      key={category.id}
      aria-hidden
      className={classNames(styles.enter, styles.word, 'block')}
    >
      {category.skill}
    </span>
  </h1>
);
