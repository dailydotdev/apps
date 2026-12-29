import type { ReactElement } from 'react';
import React, { useMemo } from 'react';
import type { SidebarMenuItem } from '../common';
import { ListIcon } from '../common';
import {
  AnalyticsIcon,
  CoinIcon,
  DevCardIcon,
  JobIcon,
  UserIcon,
} from '../../icons';
import { Section } from '../Section';
import type { SidebarSectionProps } from './common';
import { settingsUrl, walletUrl, webappUrl } from '../../../lib/constants';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useHasAccessToCores } from '../../../hooks/useCoresFeature';
import { useAlertsContext } from '../../../contexts/AlertContext';
import { useLogOpportunityNudgeClick } from '../../../hooks/log/useLogOpportunityNudgeClick';
import { useJobsFeature } from '../../../hooks/useJobsFeature';

export const ProfileSection = ({
  isItemsButton,
  ...defaultRenderSectionProps
}: SidebarSectionProps): ReactElement | null => {
  const hasAccessToCores = useHasAccessToCores();
  const { user } = useAuthContext();
  const { alerts } = useAlertsContext();
  const logOpportunityNudgeClick = useLogOpportunityNudgeClick();
  const { isJobsEnabled } = useJobsFeature();

  const menuItems: SidebarMenuItem[] = useMemo(() => {
    if (!user?.username) {
      return [];
    }

    return [
      {
        title: 'Your profile',
        path: `${webappUrl}${user.username || user.id}`,
        icon: (active: boolean) => (
          <ListIcon Icon={() => <UserIcon secondary={active} />} />
        ),
      },
      {
        title: 'Analytics',
        path: `${webappUrl}analytics`,
        icon: (active: boolean) => (
          <ListIcon Icon={() => <AnalyticsIcon secondary={active} />} />
        ),
      },
      ...(isJobsEnabled
        ? [
            {
              title: 'Jobs',
              path: `${webappUrl}jobs${
                alerts.opportunityId ? `/${alerts.opportunityId}` : ''
              }`,
              action: logOpportunityNudgeClick,
              icon: (active: boolean) => (
                <ListIcon Icon={() => <JobIcon secondary={active} />} />
              ),
            },
          ]
        : []),
      ...(hasAccessToCores
        ? [
            {
              title: 'Core wallet',
              path: walletUrl,
              icon: (active: boolean) => (
                <ListIcon Icon={() => <CoinIcon secondary={active} />} />
              ),
            },
          ]
        : []),
      {
        title: 'DevCard',
        path: `${settingsUrl}/customization/devcard`,
        icon: (active: boolean) => (
          <ListIcon Icon={() => <DevCardIcon secondary={active} />} />
        ),
      },
    ];
  }, [
    alerts.opportunityId,
    hasAccessToCores,
    isJobsEnabled,
    logOpportunityNudgeClick,
    user,
  ]);

  if (menuItems.length === 0) {
    return null;
  }

  return (
    <Section
      {...defaultRenderSectionProps}
      items={menuItems}
      isItemsButton={isItemsButton}
    />
  );
};
