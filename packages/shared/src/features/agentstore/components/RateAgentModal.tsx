import type { ReactElement } from 'react';
import React, { useState } from 'react';
import classNames from 'classnames';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { IconSize } from '../../../components/Icon';
import {
  ProfileImageSize,
  ProfilePicture,
} from '../../../components/ProfilePicture';
import { useAuthContext } from '../../../contexts/AuthContext';
import {
  ToastType,
  useToastNotification,
} from '../../../hooks/useToastNotification';
import { labels } from '../../../lib/labels';
import type { AgentstoreAgent } from '../graphql';
import { agentstoreKey, rateAgentstoreAgent } from '../graphql';
import { getAgentCreator } from '../lib';
import { AgentstoreModal } from './AgentstoreModal';
import { CreatorAvatar } from './CreatorAvatar';
import { StarsInput } from './Rating';
import styles from './agentstore.module.css';

/** The same limit the API has. */
const MAX_REVIEW_LENGTH = 500;
const LOW_STARS = 3;

/** Stars, then words if you have any. */
const RateAgentModal = ({
  agent,
  stars: initialStars = 0,
  onClose,
}: {
  agent: AgentstoreAgent;
  stars?: number;
  onClose: () => void;
}): ReactElement => {
  const { user } = useAuthContext();
  const { displayToast } = useToastNotification();
  const queryClient = useQueryClient();
  const [stars, setStars] = useState(initialStars);
  const [text, setText] = useState('');
  const { mutate: post, isPending } = useMutation({
    mutationFn: () =>
      rateAgentstoreAgent({
        id: agent.id,
        stars,
        text: text.trim() || undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: agentstoreKey(user) });
      displayToast('Posted');
      onClose();
    },
    onError: () =>
      displayToast(labels.error.generic, { variant: ToastType.Error }),
  });
  const question =
    stars < LOW_STARS ? 'What went wrong?' : 'What did it help you do?';

  return (
    <AgentstoreModal label={`Rate ${agent.name}`} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          post();
        }}
        className="flex flex-col items-center gap-5 p-6 pt-8"
      >
        <CreatorAvatar creator={getAgentCreator(agent)} size="xl" />
        <h2 className="text-center font-bold typo-title2">
          How would you rate {agent.name}?
        </h2>
        <StarsInput value={stars} size={IconSize.XXLarge} onRate={setStars} />
        {stars > 0 && (
          <div
            className={classNames(styles.enter, 'flex w-full flex-col gap-4')}
          >
            <div className="flex gap-3 rounded-16 bg-surface-float p-3">
              {user && (
                <ProfilePicture user={user} size={ProfileImageSize.Medium} />
              )}
              <textarea
                rows={3}
                aria-label={question}
                placeholder={question}
                maxLength={MAX_REVIEW_LENGTH}
                value={text}
                onChange={(event) => setText(event.target.value)}
                className="min-w-0 flex-1 resize-none bg-transparent pt-1 outline-none typo-body placeholder:text-text-quaternary"
              />
            </div>
            <Button
              type="submit"
              size={ButtonSize.Large}
              variant={ButtonVariant.Primary}
              loading={isPending}
            >
              Post
            </Button>
          </div>
        )}
      </form>
    </AgentstoreModal>
  );
};

export default RateAgentModal;
