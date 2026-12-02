import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import type { Post } from '@dailydotdev/shared/src/graphql/posts';
import { ActivePostContextProvider } from '@dailydotdev/shared/src/contexts/ActivePostContext';
import { ColumnMode, FocusColumn } from './focusColumn';
import type { ActionBarStyle } from './focusColumn';
import { HybridRail } from './rail';
import { InlineAd } from './inlineAd';
import { Viewer } from './providers';

export const ShellSidebar = (): ReactElement => (
  <nav
    aria-hidden
    className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-1 border-r border-border-subtlest-tertiary px-3 py-4 laptop:flex"
  >
    <div className="mb-4 h-8 w-28 rounded-10 bg-surface-float" />
    {['w-24', 'w-20', 'w-28', 'w-16', 'w-24', 'w-20'].map((width, index) => (
      // eslint-disable-next-line react/no-array-index-key
      <div key={index} className="flex h-10 items-center gap-3 px-2">
        <div className="size-5 rounded-6 bg-surface-float" />
        <div className={classNames('h-3 rounded-6 bg-surface-float', width)} />
      </div>
    ))}
    <span className="mt-auto px-2 text-text-quaternary typo-caption2">
      App sidebar (placeholder)
    </span>
  </nav>
);

export const Shell = ({
  shell,
  children,
}: {
  shell: boolean;
  children: ReactElement;
}): ReactElement =>
  shell ? (
    <div className="flex min-h-screen w-full bg-background-default text-text-primary">
      <ShellSidebar />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  ) : (
    children
  );

export interface PageProps {
  post: Post;
  viewer: Viewer;
  /** Draws the app's sidebar so the breakpoints land as they do live. */
  shell?: boolean;
  actionBar?: ActionBarStyle;
}

/**
 * The hybrid: the redesign's reading column and discussion inside the
 * profile and Squad page frame, with production's right sidebar for the
 * post's type. From laptop the card and the 320px rail sit side by side in
 * a centered 1024px frame (1152px from laptopL); below laptop the rail
 * stacks under the discussion, where the classic page puts it.
 */
export const HybridPostPage = ({
  post,
  shell = true,
  actionBar,
}: PageProps): ReactElement => (
  <Shell shell={shell}>
    <ActivePostContextProvider post={post}>
      <div className="mx-auto flex w-full flex-col laptop:max-w-5xl laptop:flex-row laptop:gap-4 laptop:p-4 laptop:pb-6 laptopL:max-w-6xl">
        <main className="flex min-w-0 flex-1 flex-col border-border-subtlest-tertiary bg-background-default laptop:rounded-16 laptop:border">
          <FocusColumn post={post} actionBar={actionBar} />
        </main>
        <aside className="flex w-full flex-col gap-4 border-t border-border-subtlest-tertiary px-4 py-6 tablet:px-6 laptop:w-80 laptop:shrink-0 laptop:border-0 laptop:p-0">
          <HybridRail post={post} />
        </aside>
      </div>
    </ActivePostContextProvider>
  </Shell>
);

/**
 * The redesign as the experiment shipped it, for side-by-side review: one
 * 72rem-wide card, no sidebar, the direct-sold card flattened into the
 * column, and on laptops the rail MPU in its own 300px column (the "block"
 * placement; wider screens floated it beside the column instead).
 */
export const RedesignPostPage = ({
  post,
  viewer,
  shell = true,
}: PageProps): ReactElement => (
  <Shell shell={shell}>
    <ActivePostContextProvider post={post}>
      <div className="mx-auto w-full max-w-[72rem]">
        <article className="flex w-full flex-col rounded-24 bg-background-default">
          <div className="relative flex flex-col justify-center gap-8 laptop:flex-row">
            <div className="flex min-w-0 flex-1 flex-col laptop:max-w-[48rem]">
              <FocusColumn
                post={post}
                mode={ColumnMode.Redesign}
                inlineAd={
                  viewer !== Viewer.Plus && (
                    <InlineAd postId={post.id} source={post.source} />
                  )
                }
              />
            </div>
          </div>
        </article>
      </div>
    </ActivePostContextProvider>
  </Shell>
);
