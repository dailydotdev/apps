import type { ReactElement } from 'react';
import React from 'react';
import { useRouter } from 'next/router';
import { AgentstoreHead } from '@dailydotdev/shared/src/features/agentstore/components/AgentstoreHead';
import { SubmissionPage } from '@dailydotdev/shared/src/features/agentstore/components/SubmissionPage';
import { noindexSeoProps } from '../../../next-seo';

const SubmissionRoute = (): ReactElement => {
  const { isReady, query } = useRouter();

  return (
    <>
      <AgentstoreHead hasTeam={false} />
      {isReady && <SubmissionPage id={String(query.id)} />}
    </>
  );
};

SubmissionRoute.layoutProps = {
  seo: { title: 'Agents you made', ...noindexSeoProps },
  hideAppBanner: true,
};

export default SubmissionRoute;
