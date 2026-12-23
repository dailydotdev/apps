import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import Link from '../../../components/utilities/Link';
import { useAuthContext } from '../../../contexts/AuthContext';
import { agentstoreAgentsQueryOptions } from '../graphql';
import type { AgentstoreCategory } from '../lib';
import { getAgentstoreSearchUrl } from '../lib';
import { AgentPoster, AgentRow, AgentTile } from './AgentCard';
import { AgentstoreHeader } from './AgentstoreHeader';
import { SectionTitle } from './SectionTitle';
import { Stage } from './Stage';

const RELATED = 4;

export const AgentstoreCategoryPage = ({
  category: { id, promise },
}: {
  category: AgentstoreCategory;
}): ReactElement => {
  const { user } = useAuthContext();
  const { data: agents, isSuccess } = useQuery(
    agentstoreAgentsQueryOptions(user),
  );
  const [first, ...rest] =
    agents?.filter(({ category }) => category === id) ?? [];
  const related =
    agents
      ?.filter(({ category, stage }) => category !== id && stage === 'proven')
      .slice(0, RELATED) ?? [];

  return (
    <>
      <AgentstoreHeader active={id} />
      <Stage scene={id} show="big" className="w-full flex-1">
        <div className="flex flex-col gap-10 px-4 pb-12 pt-40 tablet:px-6 laptop:pt-0">
          <h1 className="mx-auto flex max-w-2xl items-center text-center font-black typo-title1 [text-wrap:balance] tablet:typo-mega1 laptop:h-56 laptop:max-w-lg laptopL:h-80 laptopL:max-w-2xl laptopL:typo-giga3">
            {promise}
          </h1>
          {first && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-8 tablet:grid-cols-2 laptop:grid-cols-3">
              <AgentPoster
                agent={first}
                place="category"
                isLarge
                className={classNames(
                  'aspect-[5/6] tablet:col-span-2 tablet:aspect-[2/1] laptop:aspect-auto laptop:min-h-[32rem]',
                  rest.length > 0 ? 'laptop:row-span-2' : 'laptop:col-span-3',
                )}
              />
              {rest.map((agent, index) => (
                <AgentTile
                  key={agent.id}
                  agent={agent}
                  place="category"
                  position={index + 1}
                />
              ))}
            </div>
          )}
          {isSuccess && !first && (
            <div className="flex flex-col items-center gap-6 text-center">
              <h2 className="font-bold typo-title2">Nobody made one yet</h2>
              <Link href={getAgentstoreSearchUrl()} passHref>
                <Button
                  tag="a"
                  size={ButtonSize.Large}
                  variant={ButtonVariant.Primary}
                >
                  Ask for one
                </Button>
              </Link>
            </div>
          )}
          {related.length > 0 && (
            <section className="flex flex-col gap-3">
              <SectionTitle>Then you might need</SectionTitle>
              <div className="grid grid-cols-1 gap-x-10 tablet:grid-cols-2">
                {related.map((agent, index) => (
                  <AgentRow
                    key={agent.id}
                    agent={agent}
                    place="category related"
                    position={index}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </Stage>
    </>
  );
};
