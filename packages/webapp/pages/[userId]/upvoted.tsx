import type { ReactElement } from 'react';
import React from 'react';
import { ProfileSegment } from '@dailydotdev/shared/src/components/profile/ProfileSegments';
import type { ProfileLayoutProps } from '../../components/layouts/ProfileLayout';
import {
  getLayout as getProfileLayout,
  getServerSideProps as getProfileServerSideProps,
} from '../../components/layouts/ProfileLayout';
import { ProfileSegmentPage } from '../../components/layouts/ProfileLayout/ProfileSegmentPage';
import { ProfileUpvotedFeed } from '../../components/layouts/ProfileLayout/ProfileFeeds';

export const getServerSideProps = getProfileServerSideProps;

const ProfileUpvotedPage = (props: ProfileLayoutProps): ReactElement | null => (
  <ProfileSegmentPage
    {...props}
    segment={ProfileSegment.Upvoted}
    title="Upvoted posts"
    feed={ProfileUpvotedFeed}
  />
);

ProfileUpvotedPage.getLayout = getProfileLayout;
export default ProfileUpvotedPage;
