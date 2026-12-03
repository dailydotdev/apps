import React from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Mock } from 'storybook/test';
import { useRouter } from 'next/router';
import { CvProviders } from './providers';
import {
  AddWork as AddWorkFrame,
  ProfileLfg,
  ProfileMenuCvFirst,
  ProfilePage,
  SettingsEducation as SettingsEducationFrame,
  SettingsWork as SettingsWorkFrame,
} from './frames';

// The production frames the review embeds, one story each so an iframe can
// load them at a phone's or a laptop's width.

// The route each page answers on, so the sidebar and the bottom bar light
// the page they would in the app.
const route = (pathname: string, asPath: string) => () => {
  (useRouter as unknown as Mock).mockImplementation(() => ({
    replace: () => undefined,
    push: () => undefined,
    prefetch: () => Promise.resolve(),
    back: () => undefined,
    pathname,
    route: pathname,
    asPath,
    query: {},
    isReady: true,
    isFallback: false,
    events: { on: () => undefined, off: () => undefined },
  }));
};

const profileRoute = route('/[userId]', '/dana');
const settingsRoute = (page: string) =>
  route(
    `/settings/profile/experience/${page}`,
    `/settings/profile/experience/${page}`,
  );

const meta: Meta = {
  title: 'Growth/CV upload/2. Production frames',
  parameters: { layout: 'fullscreen' },
  beforeEach: profileRoute,
  decorators: [
    (Story) => (
      <CvProviders>
        <Story />
      </CvProviders>
    ),
  ],
};

export default meta;

type Story = StoryObj;

export const Profile: Story = { render: () => <ProfilePage /> };

export const ProfileEditMenu: Story = {
  render: () => <ProfilePage isEditMenuOpen />,
};

export const ProfileLfgToday: Story = {
  render: () => <ProfilePage lfg={ProfileLfg.Today} />,
};

export const ProfileLfgNameRow: Story = {
  render: () => <ProfilePage lfg={ProfileLfg.NameRow} />,
};

export const SettingsWork: Story = {
  beforeEach: settingsRoute('work'),
  render: () => <SettingsWorkFrame />,
};

export const SettingsEducation: Story = {
  beforeEach: settingsRoute('education'),
  render: () => <SettingsEducationFrame />,
};

export const AddWork: Story = {
  beforeEach: settingsRoute('edit'),
  render: () => <AddWorkFrame />,
};

export const ProfileMenu: Story = { render: () => <ProfileMenuCvFirst /> };
