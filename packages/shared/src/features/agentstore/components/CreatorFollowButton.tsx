import type { ReactElement } from 'react';
import React from 'react';
import { FollowButton } from '../../../components/contentPreference/FollowButton';
import { useContentPreferenceStatusQuery } from '../../../hooks/contentPreference/useContentPreferenceStatusQuery';
import type { AgentstoreCreator } from '../lib';

export const CreatorFollowButton = ({
  creator,
}: {
  creator: AgentstoreCreator;
}): ReactElement => {
  const { data } = useContentPreferenceStatusQuery({
    id: creator.id,
    entity: creator.type,
  });

  return (
    <FollowButton
      entityId={creator.id}
      entityName={creator.name}
      type={creator.type}
      status={data?.status}
      showSubscribe={false}
      alwaysShow
    />
  );
};
