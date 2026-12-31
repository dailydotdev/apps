import type { FormEvent, ReactElement } from 'react';
import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { WriteFreeFormSkeleton } from '@dailydotdev/shared/src/components/post/freeform/write/WriteFreeFormSkeleton';
import { PhonePostLoadingPlaceholder } from '@dailydotdev/shared/src/components/post/PostLoadingPlaceholder';
import {
  WriteFreeformContent,
  WritePage,
  WritePostHeader,
} from '@dailydotdev/shared/src/components/post/freeform';
import type {
  EditPostProps,
  Post,
} from '@dailydotdev/shared/src/graphql/posts';
import { PostType } from '@dailydotdev/shared/src/graphql/posts';
import { usePostById, usePostToSquad } from '@dailydotdev/shared/src/hooks';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { useToastNotification } from '@dailydotdev/shared/src/hooks/useToastNotification';
import type { ApiErrorResult } from '@dailydotdev/shared/src/graphql/common';
import { gqlClient } from '@dailydotdev/shared/src/graphql/common';
import { useDiscardPost } from '@dailydotdev/shared/src/hooks/input/useDiscardPost';
import type { NextSeoProps } from 'next-seo';
import { WritePostContextProvider } from '@dailydotdev/shared/src/contexts';
import { verifyPermission } from '@dailydotdev/shared/src/graphql/squads';
import {
  isSourceUserSource,
  SourcePermissions,
  SourceType,
} from '@dailydotdev/shared/src/graphql/sources';
import { ShareLink } from '@dailydotdev/shared/src/components/post/write/ShareLink';
import {
  WriteFormTab,
  WriteFormTabToFormID,
} from '@dailydotdev/shared/src/components/fields/form/common';
import { useSourcePostModerationById } from '@dailydotdev/shared/src/hooks/source/useSourcePostModerationById';
import useSourcePostModeration from '@dailydotdev/shared/src/hooks/source/useSourcePostModeration';
import { generateUserSourceAsSquad } from '@dailydotdev/shared/src/components/post/write';
import { useSchedulePost } from '@dailydotdev/shared/src/components/post/schedule/useSchedulePost';
import {
  scheduledPostsUrl,
  webappUrl,
} from '@dailydotdev/shared/src/lib/constants';
import {
  useIsPhone,
  useIsPhoneSettled,
} from '@dailydotdev/shared/src/hooks/useViewSize';
import { SmartComposerModal } from '@dailydotdev/shared/src/components/modals/post/SmartComposerModal';
import {
  canGoBackInApp,
  previousShellPath,
} from '@dailydotdev/shared/src/components/shell/shellNav';
import { Seo } from '../../../components/Seo';
import { getLayout as getMainLayout } from '../../../components/layouts/MainLayout';
import { defaultOpenGraph, defaultSeo } from '../../../next-seo';

const composerPostTypes = [PostType.Freeform, PostType.Share];

function EditPostInComposer({ post }: { post: Post }): ReactElement {
  const router = useRouter();
  const isSaved = useRef(false);
  const [isLeaving, setIsLeaving] = useState(false);

  if (isLeaving) {
    return null;
  }

  return (
    <SmartComposerModal
      isOpen
      closeOnBack={false}
      editPost={post}
      onPosted={() => {
        isSaved.current = true;
      }}
      onRequestClose={() => {
        setIsLeaving(true);
        // Saved from the post it was opened on, the editor steps back to that
        // post instead of stacking a second copy of it on top.
        const previous = previousShellPath();
        const isFromPost =
          previous === new URL(post.commentsPermalink).pathname ||
          previous === `/posts/${post.id}`;
        if ((!isSaved.current || isFromPost) && canGoBackInApp()) {
          router.back();
          return;
        }
        router.replace(post.commentsPermalink);
      }}
    />
  );
}

function WritePageEditPost(): ReactElement {
  const { query, isReady, push } = useRouter();
  const idQuery = query.id as string;
  const isModeration = query.moderation === 'true';
  const { post, isLoading } = usePostById({
    id: idQuery,
    options: { enabled: !isModeration },
  });
  const isUserSource = isSourceUserSource(post?.source);
  const { moderated, isLoading: isModerationLoading } =
    useSourcePostModerationById({ id: idQuery, enabled: isModeration });
  const { squads, user } = useAuthContext();
  const formId =
    post?.type === PostType.Share
      ? WriteFormTabToFormID[WriteFormTab.Share]
      : WriteFormTabToFormID[WriteFormTab.NewPost];

  const squad = useMemo(() => {
    if (isUserSource) {
      return generateUserSourceAsSquad(user);
    }

    return squads?.find(({ id, handle }) =>
      [id, handle].includes((post || moderated)?.source?.id),
    );
  }, [isUserSource, moderated, post, squads, user]);

  const fetchedPost = post || moderated;
  const isVerified =
    !isUserSource && verifyPermission(squad, SourcePermissions.Post);
  const { displayToast } = useToastNotification();

  // Scheduling can only be changed on a still-scheduled freeform post: the API
  // rejects schedule changes once a post is published and only allows freeform.
  const initialScheduledAt = post?.flags?.scheduledAt;
  const canReschedule =
    !!initialScheduledAt && post?.type === PostType.Freeform;
  const schedule = useSchedulePost({
    initialScheduledAt,
    clearLabel: 'Cancel scheduling',
  });
  const {
    onAskConfirmation,
    draft,
    updateDraft,
    isDraftReady,
    isUpdatingDraft,
    formRef,
    clearDraft,
  } = useDiscardPost({ post: fetchedPost });
  const onSuccess = async (link: string) => {
    onAskConfirmation(false);
    clearDraft();
    await push(link);
  };
  const { onEditFreeformPost, isPosting, isSuccess } = usePostToSquad({
    onPostSuccess: async (data) => {
      // A still-scheduled post is invisible, so its permalink 404s — send the
      // author back to their scheduled list instead of the (hidden) post.
      onSuccess(
        data.flags?.scheduledAt ? scheduledPostsUrl : data.commentsPermalink,
      );
    },
    onSourcePostModerationSuccess: (data) => onSuccess(data.source.permalink),
    onError: (data: ApiErrorResult) => {
      if (data?.response?.errors?.[0]) {
        displayToast(data?.response?.errors?.[0].message);
      }
      onAskConfirmation(true);
    },
  });

  const { onUpdatePostModeration, isPending } = useSourcePostModeration({
    onSuccess: () => onSuccess(squad.permalink),
  });
  const onClickSubmit = (
    e: FormEvent<HTMLFormElement>,
    params: Omit<EditPostProps, 'id'>,
  ) => {
    if (isPosting || isPending || isSuccess) {
      return null;
    }

    if (moderated) {
      const { title, content, image } = params;
      return onUpdatePostModeration({
        type: PostType.Freeform,
        title,
        content,
        image,
        id: moderated.id,
        sourceId: squad.id,
      });
    }

    if (canReschedule) {
      if (schedule.isScheduled) {
        const resolved = schedule.resolveScheduledAt();

        if (resolved.error) {
          displayToast(resolved.error);
          return null;
        }

        return onEditFreeformPost(
          { ...params, id: post.id, scheduledAt: resolved.iso },
          squad,
        );
      }

      // Scheduling was cancelled: publish immediately together with the edits.
      return onEditFreeformPost(
        { ...params, id: post.id, scheduledAt: null },
        squad,
      );
    }

    return onEditFreeformPost({ ...params, id: post.id }, squad);
  };

  const isAuthor =
    !!user?.id &&
    (post?.author?.id === user.id || moderated?.createdBy?.id === user.id);

  const canEdit = isAuthor;

  const isLoadingPage =
    !fetchedPost &&
    (!isReady || isLoading || isModerationLoading || !isDraftReady);

  const isForbidden =
    // @ts-expect-error temporary fix for TS error
    squad?.type === SourceType.User
      ? !canEdit
      : !isVerified || !squad || !canEdit;

  return (
    <WritePostContextProvider
      post={post}
      moderated={moderated}
      draft={draft}
      squad={squad}
      fetchedPost={fetchedPost}
      formRef={formRef}
      isUpdatingDraft={isUpdatingDraft}
      isPosting={isPosting || isSuccess}
      updateDraft={updateDraft}
      onSubmitForm={onClickSubmit}
      formId={formId}
      schedule={canReschedule ? schedule : undefined}
      title="Edit post"
      enableUpload
    >
      <WritePage isEdit isLoading={isLoadingPage} isForbidden={isForbidden}>
        <WritePostHeader isEdit />
        {fetchedPost?.type === PostType.Share ? (
          <ShareLink
            post={post}
            moderated={moderated}
            squad={squad}
            className="px-4 py-6"
            onPostSuccess={() => {
              onAskConfirmation(false);
              push(
                // @ts-expect-error temporary fix for TS error
                squad?.type === SourceType.User
                  ? `${webappUrl}${user?.username || user?.id}/posts`
                  : squad.permalink,
              );
            }}
          />
        ) : (
          <WriteFreeformContent className="px-4 py-6" />
        )}
      </WritePage>
    </WritePostContextProvider>
  );
}

function EditPost(): ReactElement {
  gqlClient.unsetHeader('content-language');

  const { query } = useRouter();
  const isModeration = query.moderation === 'true';
  const { post, isLoading } = usePostById({
    id: query.id as string,
    options: { enabled: !isModeration },
  });
  const { user, isAuthReady } = useAuthContext();
  const isPhone = useIsPhone();
  const isPhoneSettled = useIsPhoneSettled();
  // The composer edits a published post's text in place; moderation items
  // and still-scheduled posts keep the write page, which can change those.
  const opensInComposer =
    isPhone &&
    !isModeration &&
    !!user?.id &&
    post?.author?.id === user.id &&
    composerPostTypes.includes(post.type) &&
    !post.flags?.scheduledAt;
  const isDecidingEditor =
    !isModeration &&
    (!isPhoneSettled || (isPhone && (isLoading || !isAuthReady)));

  const seo: NextSeoProps = {
    title: `Edit - ${post?.title ?? ''} | ${post?.source?.name}`,
    openGraph: { ...defaultOpenGraph },
    titleTemplate: '%s | daily.dev',
    ...defaultSeo,
  };

  return (
    <>
      <Seo {...seo} noindex nofollow />
      {isDecidingEditor && (
        <>
          <div className="hidden tablet:block">
            <WriteFreeFormSkeleton isEdit />
          </div>
          <PhonePostLoadingPlaceholder className="tablet:hidden" />
        </>
      )}
      {!isDecidingEditor && opensInComposer && (
        <EditPostInComposer post={post} />
      )}
      {!isDecidingEditor && !opensInComposer && <WritePageEditPost />}
    </>
  );
}

EditPost.getLayout = getMainLayout;

export default EditPost;
