import type { ReactElement } from 'react';
import React, { useEffect, useState } from 'react';
import type { NextSeoProps } from 'next-seo';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { myCurrentPicksQueryOptions } from '@dailydotdev/shared/src/graphql/picks';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { PicksEditor } from '@dailydotdev/shared/src/components/picks/PicksEditor';
import { getPicksOrigin } from '@dailydotdev/shared/src/hooks/picks/usePicksEditor';
import ProtectedPage from '../../components/ProtectedPage';
import { getLayout } from '../../components/layouts/MainLayout';
import { noindexSeoProps } from '../../next-seo';

const getQueryValue = (value?: string | string[]): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const NewPicksContent = (): ReactElement | null => {
  const router = useRouter();
  const { user } = useAuthContext();
  const fromPicksId = getQueryValue(router.query.from);
  const addPostId = getQueryValue(router.query.add);
  // The editor opens from a shared picks page, or for someone who already has
  // picks this week and comes back to edit them.
  const origin = getPicksOrigin(router.query.origin);
  const { data: currentPicks, isError: isCurrentError } = useQuery(
    myCurrentPicksQueryOptions(user),
  );
  const hasCurrentPicks = !!currentPicks;
  // A failed read settles too: the editor shows its own retry state.
  const isLoading = currentPicks === undefined && !isCurrentError;
  const canOpen = !!fromPicksId || hasCurrentPicks;
  // Once open, stay open: the editor refetches the same read on mount and
  // its retry state must not unmount it.
  const [hasOpened, setHasOpened] = useState(false);
  const isOpen = hasOpened || canOpen;

  useEffect(() => {
    if (canOpen) {
      setHasOpened(true);
    }
  }, [canOpen]);

  useEffect(() => {
    if (user && router.isReady && !isLoading && !isOpen) {
      router.replace('/');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, router.isReady, isLoading, isOpen]);

  if (!user || !router.isReady || !isOpen) {
    return null;
  }

  return (
    <PicksEditor
      origin={origin}
      fromPicksId={fromPicksId}
      addPostId={addPostId}
    />
  );
};

// ProtectedPage comes first so a logged-out visitor is sent to auth, not
// bounced to the feed.
const NewPicksPage = (): ReactElement => (
  <ProtectedPage>
    <NewPicksContent />
  </ProtectedPage>
);

const seo: NextSeoProps = {
  title: 'Weekly picks',
  ...noindexSeoProps,
};

NewPicksPage.getLayout = getLayout;
NewPicksPage.layoutProps = { seo, hideFeedbackWidget: true };

export default NewPicksPage;
