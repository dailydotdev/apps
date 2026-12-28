import type { ReactElement } from 'react';
import React, { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import type { NextSeoProps } from 'next-seo';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { useBookmarkPost } from '@dailydotdev/shared/src/hooks/useBookmarkPost';
import { usePostById } from '@dailydotdev/shared/src/hooks/usePostById';
import { useToastNotification } from '@dailydotdev/shared/src/hooks/useToastNotification';
import { getFirstQueryParam } from '@dailydotdev/shared/src/lib/func';
import { Origin } from '@dailydotdev/shared/src/lib/log';
import ProtectedPage from '../../../components/ProtectedPage';
import { getLayout } from '../../../components/layouts/MainLayout';
import { noindexSeoProps } from '../../../next-seo';

export const pushAlreadyBookmarkedToast =
  'This post is already in your bookmarks';
export const pushBookmarkFailedToast = 'Could not bookmark this post';

const seo: NextSeoProps = { ...noindexSeoProps, title: 'Bookmark' };

// Target of the "Bookmark" button on pushes about a post: saves the post for a
// signed-in reader and shows it.
const PushBookmarkPage = (): ReactElement => {
  const router = useRouter();
  const { user } = useAuthContext();
  const { displayToast } = useToastNotification();
  const { toggleBookmark } = useBookmarkPost();
  const started = useRef<string>(undefined);
  const id = getFirstQueryParam(router.query.id);
  const { post, isError } = usePostById({
    id: (user && id) || '',
    options: { retry: false },
  });

  useEffect(() => {
    if (!user || !id || (!post && !isError) || started.current === id) {
      return;
    }

    started.current = id;

    const bookmark = async () => {
      if (!post) {
        displayToast(pushBookmarkFailedToast);
      } else if (post.bookmarked) {
        displayToast(pushAlreadyBookmarkedToast);
      } else {
        await toggleBookmark({ post, origin: Origin.Push });
      }
    };

    bookmark()
      .catch(() => displayToast(pushBookmarkFailedToast))
      .finally(() => router.replace(`/posts/${encodeURIComponent(id)}`));
    // @NOTE see https://dailydotdev.atlassian.net/l/cp/dK9h1zoM
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, id, post, isError]);

  return <ProtectedPage>{null}</ProtectedPage>;
};

PushBookmarkPage.getLayout = getLayout;
PushBookmarkPage.layoutProps = { seo };

export default PushBookmarkPage;
