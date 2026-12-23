import type { ReactElement } from 'react';
import React, { useEffect } from 'react';
import classNames from 'classnames';
import { useQuery } from '@tanstack/react-query';
import { useAuthContext } from '../../../contexts/AuthContext';
import { FlexCol } from '../../../components/utilities';
import Link from '../../../components/utilities/Link';
import {
  ProfileImageSize,
  ProfilePicture,
} from '../../../components/ProfilePicture';
import {
  Typography,
  TypographyColor,
  TypographyTag,
  TypographyType,
} from '../../../components/typography/Typography';
import { publishTimeRelativeShort } from '../../../lib/dateFormat';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../components/buttons/Button';
import { dmConversationsQueryOptions } from '../queries';
import { saveInbox } from '../savedScreen';
import type { DmConversation } from '../types';
import { getMessagePreview } from '../media';
import { DmOrigin, getMessagesUrl } from '../urls';
import { getGroupSender } from '../support';

const ConversationRow = ({
  conversation: { peer, lastMessage, unreadCount, isPreviewLoading },
  isActive,
  isMine,
}: {
  conversation: DmConversation;
  isActive: boolean;
  isMine: boolean;
}): ReactElement => {
  const isUnread = unreadCount > 0 && !isActive;
  // A group chat names whoever wrote last.
  const groupSender =
    !isMine && peer.group && getGroupSender(peer.group, lastMessage.senderId);
  const senderLabel =
    (isMine && 'You: ') ||
    (groupSender &&
      `${'username' in groupSender ? groupSender.name.split(' ')[0] : groupSender.name}: `) ||
    undefined;
  const hasUnloadedMessages = peer.group
    ? !lastMessage.body && !!peer.group.lastMessageAt
    : !lastMessage.createdAt;
  const subtitle =
    (hasUnloadedMessages && 'Open to see messages') ||
    (peer.group && !lastMessage.body && 'No messages yet') ||
    `${senderLabel ?? ''}${getMessagePreview(lastMessage.body)}`;

  return (
    <Link href={getMessagesUrl(peer.id, { origin: DmOrigin.Inbox })} passHref>
      <a
        aria-current={isActive ? 'page' : undefined}
        className={classNames(
          'flex items-center gap-3 rounded-12 px-3 py-2.5 transition-colors hover:bg-surface-hover',
          isActive && 'bg-surface-float',
        )}
      >
        <ProfilePicture
          user={peer}
          size={ProfileImageSize.Large}
          nativeLazyLoading
        />
        <FlexCol className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <Typography
              type={TypographyType.Callout}
              bold={isUnread}
              truncate
              className="flex-1"
            >
              {peer.group ? `${peer.name} support` : peer.name}
            </Typography>
            {!!lastMessage.createdAt && (
              <Typography
                tag={TypographyTag.Time}
                type={TypographyType.Caption1}
                color={TypographyColor.Tertiary}
                className="shrink-0"
                dateTime={lastMessage.createdAt}
              >
                {publishTimeRelativeShort(lastMessage.createdAt)}
              </Typography>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isPreviewLoading && !lastMessage.body ? (
              <div className="h-3 w-2/3 animate-pulse rounded-6 bg-surface-float" />
            ) : (
              <Typography
                type={TypographyType.Footnote}
                color={
                  isUnread ? TypographyColor.Primary : TypographyColor.Tertiary
                }
                truncate
                className="flex-1"
              >
                {subtitle}
              </Typography>
            )}
            {isUnread && (
              <span
                aria-label={`${unreadCount} unread`}
                className="size-2 shrink-0 rounded-full bg-accent-cabbage-default"
              />
            )}
          </div>
        </FlexCol>
      </a>
    </Link>
  );
};

export const ConversationList = ({
  activePeerId,
  onNewMessage,
}: {
  activePeerId?: string;
  onNewMessage?: () => void;
}): ReactElement => {
  const { user } = useAuthContext();
  const {
    data: conversations,
    isPending,
    isError,
    refetch,
  } = useQuery(dmConversationsQueryOptions(user));
  const userId = user?.id;

  useEffect(() => {
    if (userId && conversations) {
      saveInbox(userId, conversations);
    }
  }, [userId, conversations]);

  // A failed refresh keeps the rows already there.
  if (isError && !conversations) {
    return (
      <FlexCol className="items-center gap-3 px-6 py-10 text-center">
        <Typography
          type={TypographyType.Footnote}
          color={TypographyColor.Tertiary}
        >
          Couldn&apos;t load your messages.
        </Typography>
        <Button
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Small}
          onClick={() => refetch()}
        >
          Try again
        </Button>
      </FlexCol>
    );
  }

  if (isPending) {
    return (
      <FlexCol className="gap-2 px-3">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="h-16 animate-pulse rounded-12 bg-surface-float"
          />
        ))}
      </FlexCol>
    );
  }

  if (!conversations?.length) {
    return (
      <FlexCol className="items-center gap-1 px-6 py-10 text-center">
        <Typography type={TypographyType.Callout} bold>
          No messages yet
        </Typography>
        <Typography
          type={TypographyType.Footnote}
          color={TypographyColor.Tertiary}
        >
          Find a developer to message, or start from anyone&apos;s profile.
        </Typography>
        {onNewMessage && (
          <Button
            className="mt-3"
            variant={ButtonVariant.Secondary}
            size={ButtonSize.Small}
            onClick={onNewMessage}
          >
            Start a conversation
          </Button>
        )}
      </FlexCol>
    );
  }

  return (
    <nav aria-label="Conversations" className="flex flex-col gap-0.5 px-2">
      {conversations.map((conversation) => (
        <ConversationRow
          key={conversation.peer.id}
          conversation={conversation}
          isActive={conversation.peer.id === activePeerId}
          isMine={conversation.lastMessage.senderId === user?.id}
        />
      ))}
    </nav>
  );
};
