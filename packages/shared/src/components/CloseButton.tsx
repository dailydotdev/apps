import type { ReactElement, Ref } from 'react';
import React, { forwardRef } from 'react';
import type { ButtonPropsWithoutColor } from './buttons/Button';
import { Button, ButtonSize, ButtonVariant } from './buttons/Button';
import { MiniCloseIcon as CloseIcon } from './icons';

function CloseButtonComponent(
  {
    size = ButtonSize.Medium,
    variant = ButtonVariant.Tertiary,
    ...props
  }: ButtonPropsWithoutColor<'button'>,
  ref: Ref<HTMLButtonElement>,
): ReactElement {
  return (
    <Button
      title="Close"
      {...props}
      size={size}
      variant={variant}
      ref={ref}
      icon={<CloseIcon />}
    />
  );
}

const CloseButton = forwardRef<
  HTMLButtonElement,
  ButtonPropsWithoutColor<'button'>
>(CloseButtonComponent);

export default CloseButton;
