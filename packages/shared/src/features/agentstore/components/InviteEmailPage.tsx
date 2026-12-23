import type { ReactElement } from 'react';
import React from 'react';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { GoogleIcon } from '../../../components/icons/Google';
import { MailIcon } from '../../../components/icons/Mail';
import LogoIcon from '../../../svg/LogoIcon';
import { usePrivateHash } from '../hooks/usePrivateHash';

const SUBJECT = 'I found this for you';

/**
 * The Claude app opens only web links, so an invite sent by email stops here
 * on its way to the sender's own email. The message never leaves the browser.
 */
export const InviteEmailPage = (): ReactElement => {
  const message = usePrivateHash('agentstore_invite_email') ?? '';
  const subject = encodeURIComponent(SUBJECT);
  const body = encodeURIComponent(message);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[27.5rem] flex-col justify-center gap-7 p-6">
      <LogoIcon className={{ container: 'h-5 w-auto self-start' }} />
      <h1 className="font-bold typo-mega3">Send it from your email</h1>
      {message && (
        <p className="whitespace-pre-line break-words rounded-20 bg-surface-float px-4 py-3 typo-body">
          {message}
        </p>
      )}
      <div className="flex flex-col gap-3">
        <Button
          tag="a"
          href={`https://mail.google.com/mail/?view=cm&su=${subject}&body=${body}`}
          size={ButtonSize.XLarge}
          variant={ButtonVariant.Primary}
          icon={<GoogleIcon secondary />}
          className="w-full"
        >
          Open Gmail
        </Button>
        <Button
          tag="a"
          href={`mailto:?subject=${subject}&body=${body}`}
          size={ButtonSize.XLarge}
          variant={ButtonVariant.Float}
          icon={<MailIcon />}
          className="w-full"
        >
          Open my email app
        </Button>
      </div>
    </main>
  );
};
