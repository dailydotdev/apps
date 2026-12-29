import type { HTMLAttributes, ReactElement, RefAttributes } from 'react';
import React, { useMemo, useState } from 'react';
import type { LinkProps } from '../utilities/Link';
import Link from '../utilities/Link';
import type { TooltipProps } from './BaseTooltip';
import { getShouldLoadTooltip } from '../../lib/tooltip';
import { lazyComponent } from '../../lib/lazyComponent';

const BaseTooltip = lazyComponent<TooltipProps & { reference?: Element }>(() =>
  import(/* webpackChunkName: "lazyTooltip" */ './BaseTooltip').then(
    (mod) => mod.BaseTooltip,
  ),
);

export interface LinkWithTooltipProps extends LinkProps {
  children?: ReactElement;
  tooltip: TooltipProps;
}

export function LinkWithTooltip({
  children,
  tooltip,
  ...props
}: LinkWithTooltipProps): ReactElement {
  const [element, setElement] = useState<Element>();
  const component = useMemo(
    () => {
      const child = children as ReactElement<
        HTMLAttributes<HTMLElement> & RefAttributes<Element>
      >;

      return React.cloneElement(child, {
        ...child.props,
        'aria-label':
          typeof tooltip.content === 'string' ? tooltip.content : undefined,
        ref: (el: Element) => setElement(el),
      });
    },
    // @NOTE see https://dailydotdev.atlassian.net/l/cp/dK9h1zoM
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [children],
  );

  return (
    <>
      {getShouldLoadTooltip() && (
        <BaseTooltip {...tooltip} reference={element} />
      )}
      <Link {...props}>{component}</Link>
    </>
  );
}
