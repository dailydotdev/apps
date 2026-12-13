import type { ComponentType, ReactElement } from 'react';
import React, { useCallback, useState } from 'react';
import type { NextSeoProps } from 'next-seo';
import { useRouter } from 'next/router';

import { useIntegrationsQuery } from '@dailydotdev/shared/src/hooks/integrations/useIntegrationsQuery';

import { IconSize } from '@dailydotdev/shared/src/components/Icon';

import type { IconProps } from '@dailydotdev/shared/src/components/Icon';
import {
  FeedbackIcon,
  PlusIcon,
  RaycastIcon,
  SlackIcon,
  ZapierIcon,
} from '@dailydotdev/shared/src/components/icons';
import type { UserIntegration } from '@dailydotdev/shared/src/graphql/integrations';
import { UserIntegrationType } from '@dailydotdev/shared/src/graphql/integrations';
import { useSlack } from '@dailydotdev/shared/src/hooks/integrations/slack/useSlack';
import { UserIntegrationItem } from '@dailydotdev/shared/src/components/integrations/UserIntegrationItem';
import { NewUserIntegration } from '@dailydotdev/shared/src/components/integrations/NewUserIntegration';
import { useLogContext } from '@dailydotdev/shared/src/contexts/LogContext';
import { LogEvent, Origin } from '@dailydotdev/shared/src/lib/log';
import { useConditionalFeature } from '@dailydotdev/shared/src/hooks/useConditionalFeature';
import { featureIntegrationListings } from '@dailydotdev/shared/src/lib/featureManagement';
import { useLazyModal } from '@dailydotdev/shared/src/hooks/useLazyModal';
import { LazyModal } from '@dailydotdev/shared/src/components/modals/common/types';
import { FeedbackCategory } from '@dailydotdev/shared/src/graphql/feedback';
import { getSettingsLayout } from '../../../components/layouts/SettingsLayout';
import { AccountPageContainer } from '../../../components/layouts/SettingsLayout/AccountPageContainer';
import { defaultSeo, noindexSeoProps } from '../../../next-seo';
import { getPageSeoTitles } from '../../../components/layouts/utils';

const seo: NextSeoProps = {
  ...defaultSeo,
  ...getPageSeoTitles('Integrations'),
  ...noindexSeoProps,
};

const listedIntegrations: Array<{
  id: keyof typeof featureIntegrationListings.defaultValue;
  Icon: ComponentType<IconProps>;
  title: string;
  text: string;
  buttonText: string;
}> = [
  {
    id: 'zapier',
    Icon: ZapierIcon,
    title: 'Zapier',
    text: 'Automate workflows with your feed, bookmarks and notifications',
    buttonText: 'Connect',
  },
  {
    id: 'raycast',
    Icon: RaycastIcon,
    title: 'Raycast',
    text: 'Read your feed, search posts and open bookmarks from Raycast',
    buttonText: 'Install',
  },
];

const AccountIntegrationsPage = (): ReactElement => {
  const [state, setState] = useState<{
    openIntegration?: UserIntegration;
  }>({});
  const router = useRouter();
  const slack = useSlack();
  const { logEvent } = useLogContext();
  const { openModal } = useLazyModal();

  const { data, isPending } = useIntegrationsQuery();
  const { value: listingUrls } = useConditionalFeature({
    feature: featureIntegrationListings,
  });

  const hasNoIntegrations = data && !data.length;

  const onConnectNew = useCallback(() => {
    logEvent({
      event_name: LogEvent.StartAddingWorkspace,
      target_id: UserIntegrationType.Slack,
      extra: JSON.stringify({
        origin: Origin.Settings,
      }),
    });

    slack.connect({
      redirectPath: router.pathname,
    });
  }, [slack, logEvent, router.pathname]);

  const onRequestIntegration = () =>
    openModal({
      type: LazyModal.Feedback,
      props: {
        initialCategory: FeedbackCategory.FeatureRequest,
        initialDescription: 'Integration request: ',
      },
    });

  return (
    <AccountPageContainer title="Integrations">
      <div className="flex flex-col gap-4">
        {hasNoIntegrations && (
          <NewUserIntegration
            icon={<SlackIcon size={IconSize.Large} />}
            onConnect={onConnectNew}
            preText="Slack"
            text="Get real-time updates directly in your chosen Slack channel"
          />
        )}
        {data?.map((integration) => {
          return (
            <UserIntegrationItem
              key={integration.id}
              isOpen={state.openIntegration?.id === integration.id}
              integration={integration}
              onToggle={() => {
                setState({
                  openIntegration:
                    integration.id !== state.openIntegration?.id
                      ? integration
                      : undefined,
                });
              }}
            />
          );
        })}
        {!!data?.length && (
          <NewUserIntegration
            icon={<PlusIcon size={IconSize.Large} />}
            onConnect={onConnectNew}
            preText="Add another Slack workspace"
            text="Get real-time updates directly in your chosen Slack channel"
          />
        )}
        {!isPending && (
          <>
            {listedIntegrations.map(({ id, Icon, title, text, buttonText }) => {
              const url = listingUrls?.[id];

              return (
                <NewUserIntegration
                  key={id}
                  icon={<Icon size={IconSize.Large} />}
                  href={url || undefined}
                  disabled={!url}
                  onConnect={() =>
                    logEvent({
                      event_name: LogEvent.StartAddingIntegration,
                      target_id: id,
                      extra: JSON.stringify({ origin: Origin.Settings }),
                    })
                  }
                  preText={title}
                  text={text}
                  buttonText={url ? buttonText : 'Coming soon'}
                />
              );
            })}
            <NewUserIntegration
              icon={<FeedbackIcon size={IconSize.Large} />}
              onConnect={onRequestIntegration}
              preText="Missing an integration?"
              text="Tell us which tool you want daily.dev to work with"
              buttonText="Request"
            />
          </>
        )}
      </div>
    </AccountPageContainer>
  );
};

AccountIntegrationsPage.getLayout = getSettingsLayout;
AccountIntegrationsPage.layoutProps = { seo };

export default AccountIntegrationsPage;
