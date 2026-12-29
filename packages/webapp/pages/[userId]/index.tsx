import type { ReactElement } from 'react';
import React from 'react';
import { ProfileSegment } from '@dailydotdev/shared/src/components/profile/ProfileSegments';
import {
  getLayout as getProfileLayout,
  getServerSideProps as getProfileServerSideProps,
} from '../../components/layouts/ProfileLayout';
import type { ProfileLayoutProps } from '../../components/layouts/ProfileLayout';
import { ProfilePage } from '../../components/layouts/ProfileLayout/ProfilePage';

const ProfileIndexPage = (props: ProfileLayoutProps): ReactElement => (
  <ProfilePage {...props} segment={ProfileSegment.About} />
);

ProfileIndexPage.getLayout = getProfileLayout;
export default ProfileIndexPage;

export const getServerSideProps = getProfileServerSideProps;
