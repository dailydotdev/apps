import type { ReactElement } from 'react';
import React from 'react';
import { ProfileSegment } from '@dailydotdev/shared/src/components/profile/ProfileSegments';
import type { ProfileLayoutProps } from '../../components/layouts/ProfileLayout';
import {
  getLayout as getProfileLayout,
  getServerSideProps as getProfileServerSideProps,
} from '../../components/layouts/ProfileLayout';
import { ProfileSegmentPage } from '../../components/layouts/ProfileLayout/ProfileSegmentPage';
import { ProfileRepliesFeed } from '../../components/layouts/ProfileLayout/ProfileFeeds';

export const getServerSideProps = getProfileServerSideProps;

const ProfileCommentsPage = (
  props: ProfileLayoutProps,
): ReactElement | null => (
  <ProfileSegmentPage
    {...props}
    segment={ProfileSegment.Replies}
    title="Replies"
    feed={ProfileRepliesFeed}
  />
);

ProfileCommentsPage.getLayout = getProfileLayout;
export default ProfileCommentsPage;
