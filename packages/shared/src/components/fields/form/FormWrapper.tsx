import type { MutableRefObject, ReactElement, ReactNode } from 'react';
import React from 'react';
import classNames from 'classnames';
import type { ButtonPropsWithoutColor } from '../../buttons/Button';
import { Button, ButtonVariant } from '../../buttons/Button';
import type { ButtonColorOf } from '../../buttons/common';
import { buttonVariantColor } from '../../buttons/common';
import { PageHeader, PageHeaderTitle } from '../../layout/common';
import { ShellPage } from '../../shell/ShellPageContext';

interface Copy {
  left?: string;
  right?: string;
}
interface ClassName {
  container?: string;
  header?: string;
  title?: string;
}
export interface FormWrapperProps {
  children: ReactNode;
  className?: ClassName;
  form: string;
  copy?: Copy;
  leftButtonProps?: ButtonPropsWithoutColor<'button'>;
  rightButtonProps?: ButtonPropsWithoutColor<'button'> & {
    color?: ButtonColorOf<ButtonVariant.Primary>;
  };
  headerActions?: ReactNode;
  title?: string | React.ReactNode;
  isHeaderTitle?: boolean;
  headerRef?: MutableRefObject<HTMLDivElement>;
  // A page form on a phone: the block carries the title and the submit,
  // its back square stands in for the left button.
  inBlock?: boolean;
  // A form inside a bottom sheet: the header stays pinned under the grabber
  // while the body scrolls, and the submit sits pinned at the bottom, under
  // the thumb.
  inSheet?: boolean;
}

export function FormWrapper({
  children,
  className,
  form,
  copy = {},
  leftButtonProps = {},
  rightButtonProps = {},
  headerActions,
  title,
  isHeaderTitle,
  headerRef,
  inBlock = false,
  inSheet = false,
}: FormWrapperProps): ReactElement {
  const { left = 'Cancel', right = 'Submit' } = copy;
  const { color: submitColor, ...submitProps } = rightButtonProps;
  const titleElement = (
    <PageHeaderTitle
      className={classNames(
        'mx-4',
        !isHeaderTitle && 'mt-5',
        className?.title ?? 'typo-body',
      )}
    >
      {title}
    </PageHeaderTitle>
  );

  const submitButton = (
    <Button
      {...submitProps}
      {...buttonVariantColor(ButtonVariant.Primary, submitColor)}
      form={form}
      className={classNames(
        inBlock && '!h-[2.375rem] !rounded-14',
        submitProps.className,
      )}
    >
      {right}
    </Button>
  );

  if (inSheet) {
    return (
      <div className={classNames('flex w-full flex-col', className?.container)}>
        <PageHeader
          className={classNames(
            'sticky top-0 z-2 -mx-4 flex min-h-11 flex-row items-center gap-2 !border-0 bg-background-default px-4 py-2',
            className?.header,
          )}
          ref={headerRef}
        >
          {title && (
            <span className="min-w-0 flex-1 truncate font-bold typo-title3">
              {title}
            </span>
          )}
          {headerActions && (
            <div className="ml-auto flex items-center gap-2">
              {headerActions}
            </div>
          )}
        </PageHeader>
        {children}
        <div className="sticky bottom-0 z-2 -mx-4 mt-4 flex gap-3 border-t border-border-subtlest-tertiary bg-background-default px-4 pt-3">
          <Button
            {...leftButtonProps}
            variant={ButtonVariant.Float}
            className={classNames('flex-1', leftButtonProps.className)}
          >
            {left}
          </Button>
          <Button
            {...submitProps}
            {...buttonVariantColor(ButtonVariant.Primary, submitColor)}
            form={form}
            className={classNames('flex-1', submitProps.className)}
          >
            {right}
          </Button>
        </div>
      </div>
    );
  }

  if (inBlock) {
    return (
      <div className={classNames('flex w-full flex-col', className?.container)}>
        <ShellPage
          title={title}
          actions={
            <div className="flex items-center gap-2">
              {headerActions}
              {submitButton}
            </div>
          }
        />
        {children}
      </div>
    );
  }

  return (
    <div className={classNames('flex w-full flex-col', className?.container)}>
      <PageHeader
        className={classNames(
          'flex flex-row items-center border-b border-border-subtlest-tertiary px-4 py-2',
          className?.header,
        )}
        ref={headerRef}
      >
        <Button {...leftButtonProps} variant={ButtonVariant.Tertiary}>
          {isHeaderTitle ? null : left}
        </Button>
        {isHeaderTitle && title && titleElement}
        <div className="ml-auto flex items-center gap-2">
          {headerActions}
          {submitButton}
        </div>
      </PageHeader>
      {!isHeaderTitle && title && titleElement}
      {children}
    </div>
  );
}
