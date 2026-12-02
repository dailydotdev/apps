import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { HybridProviders, Viewer } from './providers';
import { kindNotes, PostKind, postsByKind } from './data';
import { PostPage, Version } from './versions';
import { ActionBarStyle } from './focusColumn';

export interface PageArgs {
  version: Version;
  kind: PostKind;
  viewer: Viewer;
  actionBar: ActionBarStyle;
  commentAd: boolean;
  shell: boolean;
}

export type PageStory = StoryObj<PageArgs>;

/** One live page with every review control, shared by the page folders. */
export const pageMeta = (args: Partial<PageArgs>): Meta<PageArgs> => ({
  parameters: { layout: 'fullscreen' },
  args: {
    version: Version.Hybrid,
    kind: PostKind.Article,
    viewer: Viewer.Member,
    actionBar: ActionBarStyle.Classic,
    commentAd: false,
    shell: true,
    ...args,
  },
  argTypes: {
    version: {
      name: 'Version',
      description:
        'Redesign is the experiment arm as it shipped. Classic is the real production page today.',
      control: 'inline-radio',
      options: Object.values(Version),
    },
    kind: {
      name: 'Post type',
      control: 'select',
      options: Object.values(PostKind),
    },
    viewer: {
      name: 'Viewer',
      control: 'inline-radio',
      options: Object.values(Viewer),
    },
    actionBar: {
      name: 'Action bar (hybrid)',
      description:
        'The hybrid ships production’s action row. The floating bar from the redesign is kept for a separate experiment.',
      control: 'inline-radio',
      options: Object.values(ActionBarStyle),
    },
    commentAd: {
      name: 'Fill the thread ad',
      description:
        'The direct-sold ad above the comments. Wired in production, but its placement (/v1/a/post) currently returns no ad, so it is off by default.',
    },
    shell: { name: 'App sidebar placeholder' },
  },
  render: ({ kind, viewer, version, commentAd, ...props }) => (
    <HybridProviders
      key={`${version}-${kind}-${viewer}-${commentAd}`}
      viewer={viewer}
      commentAd={commentAd}
      posts={Object.values(postsByKind)}
    >
      <PostPage
        version={version}
        post={postsByKind[kind]}
        viewer={viewer}
        {...props}
      />
    </HybridProviders>
  ),
});

export const kindStory = (kind: PostKind): PageStory => ({
  args: { kind },
  parameters: { docs: { description: { story: kindNotes[kind] } } },
});
