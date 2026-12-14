import classNames from 'classnames';
import type { ComponentProps, ReactElement } from 'react';
import React from 'react';
import Link from '../../utilities/Link';
import type { ButtonProps, ButtonSize } from '../../buttons/Button';
import { Button, ButtonVariant } from '../../buttons/Button';

interface SquadNavbarItemProps {
  buttonSize: ButtonSize;
  isActive: boolean;
  label: string;
  path?: string;
  onClick?: ButtonProps<'a'>['onClick'];
  elementProps?: Omit<ComponentProps<'li'>, 'onClick'>;
  // Override the default "…'s directory page" label when this row is reused
  // outside the Squads directory (e.g. the explore / notifications headers).
  ariaLabel?: string;
  // Pass false when the target page's data is heavy, so Next.js does not
  // fetch it for every link in view (it still prefetches on hover).
  prefetch?: boolean;
}

export function SquadDirectoryNavbarItem({
  buttonSize,
  isActive,
  label,
  path,
  onClick,
  elementProps = {},
  ariaLabel,
  prefetch,
}: SquadNavbarItemProps): ReactElement {
  const button = (
    <Button
      aria-current={isActive ? 'page' : undefined}
      aria-label={ariaLabel ?? `Navigate to ${label}'s directory page`}
      className="capitalize"
      href={path}
      onClick={onClick}
      size={buttonSize}
      tag={path ? 'a' : 'button'}
      pressed={isActive}
      variant={isActive ? ButtonVariant.Float : ButtonVariant.Tertiary}
    >
      {label}
    </Button>
  );

  return (
    <li
      {...elementProps}
      className={classNames(
        'relative py-3',
        'after:absolute after:bottom-0 after:left-0 after:right-0 after:mx-auto after:w-1/2 after:border-b-2',
        { 'after:hidden': !isActive },
        elementProps?.className,
      )}
    >
      {path ? (
        // TODO: WT-2239 - Remove legacyBehavior prop once all SquadDirectoryNavbarItem components are updated
        <Link href={path} prefetch={prefetch} legacyBehavior>
          {button}
        </Link>
      ) : (
        button
      )}
    </li>
  );
}
