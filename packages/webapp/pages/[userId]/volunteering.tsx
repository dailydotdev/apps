import type { ReactElement } from 'react';
import React from 'react';
import { useProfileExperiences } from '@dailydotdev/shared/src/features/profile/hooks/useProfileExperiences';
import type { PublicProfile } from '@dailydotdev/shared/src/lib/user';
import type { ProfileLayoutProps } from '../../components/layouts/ProfileLayout';
import {
  getLayout as getProfileLayout,
  getServerSideProps as getProfileServerSideProps,
} from '../../components/layouts/ProfileLayout';
import { ProfileExperienceDetailPage } from '../../components/layouts/ProfileLayout/ProfileExperienceDetailPage';

export const getServerSideProps = getProfileServerSideProps;

const VolunteeringPage = ({
  user,
  noindex,
}: ProfileLayoutProps & { user: PublicProfile }): ReactElement => {
  const { volunteering } = useProfileExperiences(user);

  return (
    <ProfileExperienceDetailPage
      user={user}
      noindex={noindex}
      experiences={volunteering}
      title="Volunteering"
      seoTitle={`Volunteering experience for ${user.name} (@${user.username})`}
    />
  );
};

VolunteeringPage.getLayout = getProfileLayout;
export default VolunteeringPage;
