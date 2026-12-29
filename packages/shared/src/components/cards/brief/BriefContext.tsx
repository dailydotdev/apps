import type { Attributes, FC } from 'react';
import React, { useMemo } from 'react';
import { createContextProvider } from '../../../lib/createContextProvider';
import type { Post } from '../../../graphql/posts';
import { usePersistentState } from '../../../hooks';
import { useAuthContext } from '../../../contexts/AuthContext';
import { oneHour } from '../../../lib/dateFormat';

type BriefContext = {
  brief?: Pick<Post, 'id'> & {
    createdAt: Date;
  };
  setBrief: (brief: BriefContext['brief']) => Promise<void>;
};

const briefStaleMs = 4 * oneHour * 1000;

const [BriefContextProvider, useBriefContext] = createContextProvider(
  (): BriefContext => {
    const { user } = useAuthContext();

    // `user` is null for logged-out visitors (e.g. the extension new tab
    // before sign-in), so the key must not dereference it.
    const [storedBrief, setBrief] = usePersistentState<BriefContext['brief']>(
      `brief_card_${user?.id ?? 'anonymous'}_v6`,
      undefined,
    );

    const brief = useMemo(() => {
      if (!storedBrief) {
        return undefined;
      }

      const createdAt = new Date(storedBrief.createdAt);

      if (Date.now() - createdAt.getTime() > briefStaleMs) {
        return undefined;
      }

      return storedBrief;
    }, [storedBrief]);

    return {
      brief,
      setBrief,
    };
  },
);

function withBriefContext<T extends Attributes>(Component: FC<T>) {
  return function WithBriefContextComponent(props: T) {
    return (
      <BriefContextProvider>
        <Component {...props} />
      </BriefContextProvider>
    );
  };
}

export { BriefContextProvider, useBriefContext, withBriefContext };
