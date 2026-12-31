import type { MouseEvent, ReactElement, ReactNode } from 'react';
import React from 'react';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { AgentMark } from '../../squads/components/checkout/AgentMark';
import type { ChatApp } from '../chatApps';

/** The one thing to press on a page, sized to go with the headline. */
export const bigButtonClassName = '!h-16 !text-[1.375rem]';

/** Takes people to a chat app, with its mark in front of the words. */
export const AppButton = ({
  app,
  children,
  ...props
}: {
  app: ChatApp;
  href: string;
  target?: string;
  rel?: string;
  onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
  children: ReactNode;
}): ReactElement => (
  <Button
    {...props}
    tag="a"
    size={ButtonSize.XLarge}
    variant={ButtonVariant.Primary}
    icon={
      <AgentMark
        mark={app.mark}
        className="size-8 rounded-8"
        glyphClassName="size-5"
      />
    }
    className={`${bigButtonClassName} !justify-start !gap-2.5 !pl-4 !pr-6`}
  >
    {children}
  </Button>
);
