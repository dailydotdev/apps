import type { ReactElement } from 'react';
import React, { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import type { NextSeoProps } from 'next-seo';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { useLogContext } from '@dailydotdev/shared/src/contexts/LogContext';
import { useRequestProtocol } from '@dailydotdev/shared/src/hooks/useRequestProtocol';
import { useToastNotification } from '@dailydotdev/shared/src/hooks/useToastNotification';
import { ADD_BOOKMARKS_MUTATION } from '@dailydotdev/shared/src/graphql/posts';
import { getFirstQueryParam } from '@dailydotdev/shared/src/lib/func';
import { LogEvent, TargetType } from '@dailydotdev/shared/src/lib/log';
import ProtectedPage from '../../../components/ProtectedPage';
import { getLayout } from '../../../components/layouts/MainLayout';
import { noindexSeoProps } from '../../../next-seo';

export const pushBookmarkToast = 'Bookmarked!';
export const pushBookmarkFailedToast =
  'Could not bookmark this post. Please try again.';

const seo: NextSeoProps = { ...noindexSeoProps, title: 'Bookmark' };

// Target of the "Bookmark" button on pushes about a post: saves the post for a
// signed-in reader and shows it.
const PushBookmarkPage = (): ReactElement => {
  const router = useRouter();
  const { user } = useAuthContext();
  const { logEvent } = useLogContext();
  const { displayToast } = useToastNotification();
  const { requestMethod } = useRequestProtocol();
  const started = useRef(false);
  const id = getFirstQueryParam(router.query.id);

  useEffect(() => {
    if (!user || !id || started.current) {
      return;
    }

    started.current = true;
    requestMethod(ADD_BOOKMARKS_MUTATION, { data: { postIds: [id] } })
      .then(() => {
        logEvent({
          event_name: LogEvent.BookmarkPost,
          target_type: TargetType.Post,
          target_id: id,
          extra: JSON.stringify({ origin: 'push' }),
        });
        displayToast(pushBookmarkToast);
      })
      .catch(() => displayToast(pushBookmarkFailedToast))
      .finally(() => router.replace(`/posts/${encodeURIComponent(id)}`));
    // @NOTE see https://dailydotdev.atlassian.net/l/cp/dK9h1zoM
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, id]);

  return <ProtectedPage>{null}</ProtectedPage>;
};

PushBookmarkPage.getLayout = getLayout;
PushBookmarkPage.layoutProps = { seo };

export default PushBookmarkPage;
