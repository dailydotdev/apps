import type { ReactElement } from 'react';
import React from 'react';
import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import { useAuthContext } from '../../contexts/AuthContext';
import type { Post } from '../../graphql/posts';
import type { AgentstorePostAgents } from './graphql';
import { agentstorePostAgentsQueryOptions } from './graphql';
import { useAgentstoreEnabled } from './hooks/useAgentstoreEnabled';
import { useCreatorAgents } from './hooks/useCreatorAgents';
import { isPostAboutAgent } from './lib';

// Where Agents show up in the rest of daily.dev. Nothing is downloaded or
// asked for until the store is open to the person.

const ProfileAgents = dynamic(() =>
  import(
    /* webpackChunkName: "creatorAgents" */ './components/CreatorAgents'
  ).then((mod) => mod.ProfileAgents),
);

const CompanyAgents = dynamic(() =>
  import(
    /* webpackChunkName: "creatorAgents" */ './components/CreatorAgents'
  ).then((mod) => mod.CompanyAgents),
);

const RelatedAgents = dynamic(() =>
  import(/* webpackChunkName: "postAgents" */ './components/PostAgents').then(
    (mod) => mod.RelatedAgents,
  ),
);

const PostCreatorAgent = dynamic(() =>
  import(/* webpackChunkName: "postAgents" */ './components/PostAgents').then(
    (mod) => mod.PostCreatorAgent,
  ),
);

export const ProfileAgentsShelf = ({
  userId,
}: {
  userId: string;
}): ReactElement | null => {
  const { agents } = useCreatorAgents(userId);

  return agents.length ? <ProfileAgents agents={agents} /> : null;
};

export const CompanyAgentsShelf = ({
  sourceId,
}: {
  sourceId?: string;
}): ReactElement | null => {
  const { agents } = useCreatorAgents(sourceId);

  return agents.length ? <CompanyAgents agents={agents} /> : null;
};

const usePostAgents = (post: Post): AgentstorePostAgents | undefined => {
  const { user } = useAuthContext();
  const isEnabled = useAgentstoreEnabled();
  const { data } = useQuery({
    ...agentstorePostAgentsQueryOptions(user, {
      id: post.id,
      authorId: post.author?.id,
      sourceId: post.source?.id,
    }),
    enabled: isEnabled && !!post.id,
  });

  return isEnabled ? data : undefined;
};

export const PostAgentsWidget = ({
  post,
}: {
  post: Post;
}): ReactElement | null => {
  const agents = usePostAgents(post);

  return agents?.related.length ? (
    <RelatedAgents agents={agents.related} />
  ) : null;
};

export const PostAgentCard = ({
  post,
  className,
}: {
  post: Post;
  className?: string;
}): ReactElement | null => {
  const agents = usePostAgents(post);
  const agent = agents?.own.find((item) => isPostAboutAgent(post, item));

  return agent ? (
    <PostCreatorAgent agent={agent} className={className} />
  ) : null;
};
