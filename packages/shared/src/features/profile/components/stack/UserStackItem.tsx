import type { ReactElement, ReactNode } from 'react';
import React, { useCallback, useRef, useState } from 'react';
import classNames from 'classnames';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Link from '../../../../components/utilities/Link';
import ConditionalWrapper from '../../../../components/ConditionalWrapper';
import type { UserStack } from '../../../../graphql/user/userStack';
import {
  Typography,
  TypographyType,
  TypographyColor,
} from '../../../../components/typography/Typography';
import {
  Button,
  ButtonSize,
  ButtonVariant,
} from '../../../../components/buttons/Button';
import { EditIcon, MenuIcon, TrashIcon } from '../../../../components/icons';
import { ToolLogo } from '../../../../components/tools/ToolLogo';
import { formatMonthYearOnly } from '../../../../lib/dateFormat';
import { Tooltip } from '../../../../components/tooltip/Tooltip';
import { useToolTopSquads } from '../../hooks/useToolTopSquads';
import { UserStackTopSquadsTooltip } from './UserStackTopSquadsTooltip';
import { useEngagementAdsContext } from '../../../../contexts/EngagementAdsContext';
import { SponsoredTooltip } from '../../../../components/brand/SponsoredTooltip';
import { useLogContext } from '../../../../contexts/LogContext';
import { LogEvent, Origin, TargetType } from '../../../../lib/log';
import { getEngagementLogExtra } from '../../../../lib/engagementAds';

interface UserStackItemProps {
  item: UserStack;
  isOwner: boolean;
  onEdit?: (item: UserStack) => void;
  onDelete?: (item: UserStack) => void;
}

interface UserStackItemBodyProps extends UserStackItemProps {
  className?: string;
  dragHandle?: ReactNode;
}

function UserStackItemBody({
  item,
  isOwner,
  onEdit,
  onDelete,
  className,
  dragHandle,
}: UserStackItemBodyProps): ReactElement {
  const [shouldFetchTooltipData, setShouldFetchTooltipData] = useState(false);
  const { tool, startedAt } = item;
  const title = item.title ?? tool.title;
  const { topSquads, isPending, isError } = useToolTopSquads({
    toolId: tool.id,
    enabled: shouldFetchTooltipData,
  });
  const { getCreativeForTool } = useEngagementAdsContext();
  const sponsoredCreative = getCreativeForTool(title);
  const { logEvent } = useLogContext();
  const hasLoggedHoverRef = useRef(false);

  const iconUrl = sponsoredCreative?.logo || tool.faviconUrl;
  // Sponsored rows keep their pre-existing behavior: the tooltip CTA is the
  // interaction, so the label doesn't also link to /tools.
  const isLinkable = !!tool.slug && !sponsoredCreative;

  const handleLinkClick = useCallback(() => {
    logEvent({
      event_name: LogEvent.Click,
      target_type: TargetType.Tool,
      target_id: tool.slug,
      extra: JSON.stringify({ origin: Origin.ProfileStack }),
    });
  }, [logEvent, tool.slug]);

  const handleSponsoredHover = useCallback(() => {
    if (!sponsoredCreative || hasLoggedHoverRef.current) {
      return;
    }
    hasLoggedHoverRef.current = true;
    logEvent({
      event_name: LogEvent.HoverEngagementTooltip,
      target_id: title,
      extra: JSON.stringify({
        origin: Origin.ProfileStack,
        ...getEngagementLogExtra(sponsoredCreative),
      }),
    });
  }, [logEvent, sponsoredCreative, title]);

  // startedAt is a calendar date (stored as midnight UTC), so render it in UTC
  // to avoid showing the previous month for users west of UTC.
  const usingSince = startedAt
    ? `Since ${formatMonthYearOnly(new Date(startedAt), { utc: true })}`
    : null;

  const tooltipContent = sponsoredCreative ? (
    <SponsoredTooltip
      config={{
        keywords: [],
        tooltipTitle: sponsoredCreative.name,
        tooltipDescription: sponsoredCreative.body,
        ctaText: sponsoredCreative.cta,
        ctaUrl: sponsoredCreative.url,
        highlightStyle: 'dotted',
        triggerOn: 'hover',
      }}
      brandName={sponsoredCreative.name}
      brandLogo={sponsoredCreative.logo}
      colors={{
        primary: sponsoredCreative.primaryColor,
        secondary: sponsoredCreative.secondaryColor,
      }}
    />
  ) : (
    <UserStackTopSquadsTooltip
      toolTitle={title}
      toolFaviconUrl={tool.faviconUrl}
      toolUrl={tool.url}
      topSquads={topSquads}
      isPending={isPending}
      hasError={isError}
    />
  );

  return (
    <Tooltip
      content={tooltipContent}
      side="top"
      align="start"
      sideOffset={8}
      collisionPadding={12}
      showArrow={!sponsoredCreative}
      className={classNames(
        sponsoredCreative
          ? '!max-w-none !rounded-16 !bg-transparent !p-0'
          : '!max-w-none !rounded-14 !border !border-border-subtlest-secondary !bg-background-popover !p-0 !text-text-primary !shadow-2 [&>.TooltipArrow]:!fill-background-popover',
      )}
    >
      <div
        className={classNames(
          'group relative flex items-center justify-between gap-3 rounded-12 border border-border-subtlest-tertiary px-3 pb-2.5 pt-2',
          'hover:border-border-subtlest-secondary',
          className,
        )}
        onMouseEnter={() => {
          setShouldFetchTooltipData(true);
          handleSponsoredHover();
        }}
        onFocusCapture={() => {
          setShouldFetchTooltipData(true);
          handleSponsoredHover();
        }}
      >
        <div className="flex min-w-0 shrink items-center gap-2">
          {dragHandle}
          <ConditionalWrapper
            condition={isLinkable}
            wrapper={(labelChildren) => (
              <Link href={`/tools/${tool.slug}`}>
                <a
                  href={`/tools/${tool.slug}`}
                  className="flex min-w-0 items-center gap-2"
                  onClick={handleLinkClick}
                >
                  {labelChildren}
                </a>
              </Link>
            )}
          >
            <div className="flex min-w-0 items-center gap-2">
              <ToolLogo
                title={title}
                faviconUrl={iconUrl}
                // Sponsored rows stay creative-only: a site-resolved logo on
                // an ad surface could misrepresent what the sponsor supplied.
                url={sponsoredCreative ? null : tool.url}
                className={classNames(
                  'size-6 typo-footnote',
                  sponsoredCreative ? 'rounded-full' : 'rounded',
                )}
                plateClassName={sponsoredCreative ? 'p-0.5' : undefined}
              />
              {!!title && (
                <div className="flex min-w-0 flex-1 flex-col">
                  <Typography
                    type={TypographyType.Callout}
                    color={TypographyColor.Primary}
                    bold
                    truncate
                  >
                    {title}
                  </Typography>
                  {!!usingSince && (
                    <Typography
                      type={TypographyType.Caption1}
                      color={TypographyColor.Tertiary}
                    >
                      {usingSince}
                    </Typography>
                  )}
                </div>
              )}
            </div>
          </ConditionalWrapper>
        </div>
        {isOwner && (
          <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            {onEdit && (
              <Button
                variant={ButtonVariant.Tertiary}
                size={ButtonSize.XSmall}
                icon={<EditIcon />}
                onClick={(e: React.MouseEvent) => {
                  e.stopPropagation();
                  onEdit(item);
                }}
                aria-label="Edit stack item"
              />
            )}
            {onDelete && (
              <Button
                variant={ButtonVariant.Tertiary}
                size={ButtonSize.XSmall}
                icon={<TrashIcon />}
                onClick={(e: React.MouseEvent) => {
                  e.stopPropagation();
                  onDelete(item);
                }}
                aria-label="Delete stack item"
              />
            )}
          </div>
        )}
      </div>
    </Tooltip>
  );
}

export function UserStackItem(props: UserStackItemProps): ReactElement {
  return <UserStackItemBody {...props} />;
}

interface SortableUserStackItemProps extends UserStackItemProps {
  isDraggable?: boolean;
}

export function SortableUserStackItem({
  item,
  isDraggable = true,
  ...props
}: SortableUserStackItemProps): ReactElement {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !isDraggable,
    data: {
      type: 'stack-item',
      section: item.section,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  const title = item.title ?? item.tool.title;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={classNames(
        'relative touch-none',
        isDragging && 'z-10 opacity-70',
      )}
    >
      <UserStackItemBody
        item={item}
        {...props}
        className="touch-none"
        dragHandle={
          props.isOwner && isDraggable ? (
            <Button
              ref={setActivatorNodeRef}
              variant={ButtonVariant.Tertiary}
              size={ButtonSize.XSmall}
              icon={<MenuIcon className="rotate-90 text-text-tertiary" />}
              aria-label={`Drag ${title}`}
              className="cursor-grab opacity-0 active:cursor-grabbing group-hover:opacity-100"
              {...attributes}
              {...listeners}
            />
          ) : null
        }
      />
    </div>
  );
}
