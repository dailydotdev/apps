import type { ReactElement } from 'react';
import React from 'react';
import type { Squad } from '@dailydotdev/shared/src/graphql/sources';
import { useCompanyPageHotjarEvents } from '@dailydotdev/shared/src/features/squads/components/companyPage/useCompanyPageHotjarEvents';
import { StartupsHotjar } from '../Pixels';

// On a company page its admin manages: the stages it reaches while they watch
export const CompanyPageHotjarEvents = ({
  squad,
}: {
  squad: Squad;
}): ReactElement => {
  useCompanyPageHotjarEvents(squad);

  return <StartupsHotjar />;
};
