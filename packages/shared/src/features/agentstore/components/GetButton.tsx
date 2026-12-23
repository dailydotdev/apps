import type { ReactElement } from 'react';
import React from 'react';
import classNames from 'classnames';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { VIcon } from '../../../components/icons/V';
import Link from '../../../components/utilities/Link';
import { useAgentstoreContext } from '../AgentstoreContext';
import type { AgentstoreAgent } from '../graphql';
import type { AgentstorePlace } from '../lib';
import { hasAgent, myAgentsUrl } from '../lib';

export const GetButton = ({
  agent,
  place,
  size = ButtonSize.Small,
  isWide,
  className,
}: {
  agent: AgentstoreAgent;
  place: AgentstorePlace;
  size?: ButtonSize;
  /** On the Agent's own page, where there is room for words. */
  isWide?: boolean;
  className?: string;
}): ReactElement => {
  const { getAgent } = useAgentstoreContext();

  if (hasAgent(agent)) {
    return (
      <Link href={myAgentsUrl} passHref>
        <Button
          tag="a"
          size={size}
          variant={isWide ? ButtonVariant.Subtle : ButtonVariant.Tertiary}
          icon={<VIcon />}
          aria-label={`You have ${agent.name}`}
          className={classNames('min-w-16', className)}
        >
          {isWide ? `You have ${agent.name}` : undefined}
        </Button>
      </Link>
    );
  }

  return (
    <Button
      type="button"
      size={size}
      variant={ButtonVariant.Primary}
      disabled={agent.stage === 'retired'}
      aria-label={`Get ${agent.name}`}
      className={classNames('min-w-16', className)}
      onClick={() => getAgent(agent, place)}
    >
      {isWide ? `Get ${agent.name}` : 'Get'}
    </Button>
  );
};
