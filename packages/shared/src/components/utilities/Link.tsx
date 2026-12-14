// eslint-disable-next-line no-restricted-imports
import type { LinkProps as NextLinkProps } from 'next/link';
// eslint-disable-next-line no-restricted-imports
import NextLink from 'next/link';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import React, { isValidElement } from 'react';

interface LinkProps extends NextLinkProps {
  children?: ReactElement | ReactNode | string;
}

const Link = ({ href, children, ...props }: LinkProps): ReactElement => {
  if (
    isValidElement<ComponentProps<'a'>>(children) &&
    children.type === 'a' &&
    children.props.ref
  ) {
    return <NextLink {...props} {...children.props} href={href} />;
  }

  return (
    <NextLink legacyBehavior href={href} {...props}>
      {children}
    </NextLink>
  );
};

export type { LinkProps };
export default Link;
