import type { ReactElement } from 'react';
import React from 'react';
import { ButtonSize } from '../../../components/buttons/Button';
import Link from '../../../components/utilities/Link';
import LogoIcon from '../../../svg/LogoIcon';
import type { AgentstoreAgentDetails } from '../graphql';
import { agentstoreUrl, getAgentCreator } from '../lib';
import { Facts, Needs } from './AgentDetails';
import { AgentVideo } from './AgentGallery';
import { Cover } from './Cover';
import { CreatorAvatar } from './CreatorAvatar';
import { GetButton } from './GetButton';
import { Glow } from './Stage';
import { WorksWith } from './ToolMark';

const pictureClassName =
  'aspect-[4/3] w-full laptop:aspect-auto laptop:h-screen';

/**
 * Where a creator's own link lands. It has one Agent and no others: people
 * came for this creator.
 */
export const CreatorLinkPage = ({
  agent,
}: {
  agent: AgentstoreAgentDetails;
}): ReactElement => {
  const creator = getAgentCreator(agent);
  const video = agent.media.find(({ type }) => type === 'video');
  const [prompt] = agent.current.prompts;

  return (
    <main className="grid min-h-screen grid-cols-1 laptop:grid-cols-[minmax(0,1.4fr)_minmax(28rem,1fr)]">
      <div className="laptop:sticky laptop:top-0 laptop:h-screen">
        {video ? (
          <AgentVideo
            agent={agent}
            url={video.url}
            className={pictureClassName}
          />
        ) : (
          <Cover agent={agent} className={pictureClassName} />
        )}
      </div>
      <Glow
        agent={agent}
        from="side"
        className="flex flex-col justify-center gap-6 px-6 pb-12 pt-6 laptop:px-14"
      >
        <div className="flex items-center gap-3">
          <CreatorAvatar creator={creator} />
          <span className="flex min-w-0 flex-1 flex-col">
            <strong className="typo-callout">{creator.name}</strong>
            {creator.about && (
              <span className="line-clamp-2 text-text-tertiary typo-footnote">
                {creator.about}
              </span>
            )}
          </span>
        </div>
        <div className="flex flex-col gap-3">
          <h1 className="font-black typo-mega3 laptop:typo-mega1">
            {agent.promise}
          </h1>
          <p className="text-text-secondary typo-body">{agent.about}</p>
        </div>
        {prompt && (
          <p className="w-fit max-w-full self-end rounded-20 rounded-br-4 bg-surface-float px-5 py-4 typo-title3">
            {prompt}
          </p>
        )}
        <GetButton
          agent={agent}
          place="creator link"
          size={ButtonSize.XLarge}
          isWide
          className="w-full"
        />
        <Facts agent={agent} />
        <Needs needs={agent.current.needs} />
        <div className="flex items-end gap-2">
          <span className="min-w-0 flex-1">
            <WorksWith />
          </span>
          <Link href={agentstoreUrl} legacyBehavior passHref>
            <a
              aria-label="Agentstore by daily.dev"
              className="focus-outline ml-auto rounded-8 p-1 text-text-tertiary hover:text-text-primary"
            >
              <LogoIcon className={{ container: 'h-4 w-auto' }} />
            </a>
          </Link>
        </div>
      </Glow>
    </main>
  );
};
