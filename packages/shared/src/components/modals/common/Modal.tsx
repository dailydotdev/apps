import type { ReactElement } from 'react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import ReactModal from 'react-modal';
import classNames from 'classnames';
import { ModalHeader } from './ModalHeader';
import { ModalBody } from './ModalBody';
import { ModalFooter } from './ModalFooter';
import { ModalSidebar } from './ModalSidebar';
import type { ModalStep, ModalTabItem } from './types';
import {
  ModalKind,
  ModalPropsContext,
  ModalSize,
  modalTabTitle,
} from './types';
import classed from '../../../lib/classed';
import { ModalStepsWrapper } from './ModalStepsWrapper';
import type { LogEvent } from '../../../lib/log';
import { useViewSize, ViewSize } from '../../../hooks';
import type { DrawerOnMobileProps } from '../../drawers';
import { Drawer } from '../../drawers';
import type { FormWrapperProps } from '../../fields/form';
import { FormWrapper } from '../../fields/form';
import ConditionalWrapper from '../../ConditionalWrapper';
import { initReactModal, isExtension } from '../../../lib/func';

export interface ModalProps extends ReactModal.Props, DrawerOnMobileProps {
  children?: React.ReactNode;
  kind?: ModalKind;
  size?: ModalSize;
  tabs?: string[] | ModalTabItem[];
  steps?: ModalStep[];
  defaultView?: string;
  onViewChange?: (view: string) => void;
  onLogNext?: LogEvent;
  onLogPrev?: LogEvent;
  isDrawerOnMobile?: boolean;
  formProps?: Omit<FormWrapperProps, 'children'>;
  placeholderAmount?: number;
}

export type LazyModalCommonProps = Pick<
  ModalProps,
  'isOpen' | 'onRequestClose' | 'parentSelector' | 'onAfterClose'
> & { onRequestClose: (e?: React.MouseEvent | React.KeyboardEvent) => void };

const modalKindToOverlayClassName: Record<ModalKind, string> = {
  [ModalKind.FixedCenter]: 'tablet:justify-center',
  [ModalKind.FlexibleCenter]: 'justify-center',
  [ModalKind.FlexibleTop]: '',
  [ModalKind.FixedBottom]: 'justify-end',
};
const modalKindAndSizeToOverlayClassName: Partial<
  Record<ModalKind, Partial<Record<ModalSize, string>>>
> = {
  [ModalKind.FlexibleTop]: {
    [ModalSize.Small]: 'tablet:pt-20',
    [ModalSize.Medium]: 'tablet:pt-20',
  },
};
const modalKindToClassName: Record<ModalKind, string> = {
  [ModalKind.FixedCenter]: 'tablet:h-[40rem] tablet:max-h-[calc(100vh-5rem)]',
  [ModalKind.FlexibleCenter]:
    'tablet:mx-4 max-w-[calc(100vw-2rem)] tablet:max-h-[min(calc(100vh-5rem),40rem)]',
  [ModalKind.FlexibleTop]: '',
  [ModalKind.FixedBottom]: 'rounded-b-none max-h-[34.75rem]',
};
const modalKindAndSizeToClassName: Partial<
  Record<ModalKind, Partial<Record<ModalSize, string>>>
> = {
  [ModalKind.FlexibleTop]: {
    [ModalSize.XSmall]: 'laptop:mt-16 laptop:mb-10',
    [ModalSize.Medium]: 'min-h-[25rem] tablet:max-h-[calc(100vh-10rem)]',
    [ModalSize.Large]: 'laptop:mt-16 laptop:mb-10',
    [ModalSize.XLarge]: 'laptop:mt-16 laptop:mb-10',
  },
};
export const modalSizeToClassName: Record<ModalSize, string> = {
  [ModalSize.XSmall]: 'tablet:w-[21.25rem]',
  [ModalSize.Small]: 'tablet:w-[26.25rem]',
  [ModalSize.Medium]: 'tablet:w-[35rem]',
  [ModalSize.Large]: 'tablet:w-[47.875rem]',
  [ModalSize.XLarge]: 'tablet:w-[69.25rem]',
};

let openModalCount = 0;

// Menus, popovers and drawers standing over a modal own Escape while open.
const escapeLayerSelector =
  '[role="menu"], [data-radix-popper-content-wrapper], [role="dialog"]:not(.ReactModal__Content)';

/**
 * react-modal only closes on Escape while focus is inside its content. Clicking
 * the overlay's empty space, moving to the next post or a blur leaves focus on
 * the body, and Escape then did nothing. Close the top-most modal on Escape
 * when focus is outside every modal; inside one, react-modal still handles it.
 */
export const shouldCloseOnDocumentEscape = (
  event: KeyboardEvent,
  content: HTMLElement | null,
): boolean => {
  if (event.key !== 'Escape' || event.defaultPrevented || !content) {
    return false;
  }

  const active = document.activeElement;
  if (active?.closest?.('.ReactModal__Content')) {
    return false;
  }

  if (document.querySelector(escapeLayerSelector)) {
    return false;
  }

  const modals = document.querySelectorAll('.ReactModal__Content');
  return modals[modals.length - 1] === content;
};

export function Modal({
  defaultView,
  className,
  overlayClassName,
  children,
  kind = ModalKind.FlexibleCenter,
  size = ModalSize.Medium,
  onViewChange,
  onLogNext,
  onLogPrev,
  onRequestClose,
  tabs,
  steps,
  isDrawerOnMobile,
  drawerProps,
  shouldCloseOnOverlayClick,
  formProps,
  shouldCloseOnEsc = true,
  contentRef,
  ...props
}: ModalProps): ReactElement | null {
  if (!isExtension) {
    initReactModal({
      modalObject: ReactModal,
      appElement: '#__next',
    });
  }

  const stepTitle = steps ? steps?.[0].key : undefined;
  const tabTitle = tabs ? modalTabTitle(tabs[0]) : undefined;
  const isMobile = useViewSize(ViewSize.MobileL);
  const isDrawerOpen = isDrawerOnMobile && isMobile;
  const isForm = formProps && isMobile;
  const [activeView, setView] = useState<string | undefined>(
    isMobile && tabs ? defaultView : (defaultView ?? stepTitle ?? tabTitle),
  );
  const opensOverModal = useMemo(
    () => props.isOpen && openModalCount > 0,
    [props.isOpen],
  );

  useEffect(() => {
    if (!props.isOpen) {
      return undefined;
    }

    openModalCount += 1;
    return () => {
      openModalCount -= 1;
    };
  }, [props.isOpen]);

  const contentElement = useRef<HTMLDivElement | null>(null);
  const setContentRef = useCallback(
    (node: HTMLDivElement) => {
      contentElement.current = node;
      contentRef?.(node);
    },
    [contentRef],
  );

  useEffect(() => {
    if (!props.isOpen || !shouldCloseOnEsc || !onRequestClose || isDrawerOpen) {
      return undefined;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!shouldCloseOnDocumentEscape(event, contentElement.current)) {
        return;
      }

      event.preventDefault();
      onRequestClose(event as unknown as React.KeyboardEvent);
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [props.isOpen, shouldCloseOnEsc, onRequestClose, isDrawerOpen]);

  const setActiveView = (view?: string) => {
    if (onViewChange && view) {
      onViewChange(view);
    }
    setView(view);
  };

  const content = (
    <ModalPropsContext.Provider
      value={{
        activeView,
        size,
        kind,
        onViewChange,
        onRequestClose: onRequestClose ?? null,
        setActiveView,
        steps,
        tabs,
        onLogNext,
        onLogPrev,
        isDrawer: isDrawerOpen,
        isForm,
        isMobile,
      }}
    >
      <ConditionalWrapper
        condition={isForm ?? false}
        wrapper={(component) => (
          <FormWrapper
            {...(formProps as Omit<FormWrapperProps, 'children'>)}
            inSheet={isDrawerOpen}
            leftButtonProps={{
              ...(formProps?.leftButtonProps ?? {}),
              onClick: onRequestClose,
            }}
          >
            {component}
          </FormWrapper>
        )}
      >
        {children}
      </ConditionalWrapper>
    </ModalPropsContext.Provider>
  );

  if (isDrawerOpen) {
    // react-modal renders nothing while closed; the sheet must do the same
    // for the modals that stay mounted with isOpen false.
    if (props.isOpen === false) {
      return null;
    }

    return (
      <Drawer
        displayCloseButton
        // A modal can be rendered from anywhere in a page; its sheet still
        // belongs above the fixed block and bar, so it mounts on the root.
        appendOnRoot
        {...drawerProps}
        isOpen
        onAfterClose={props?.onAfterClose}
        onAfterOpen={props?.onAfterOpen}
        onClose={(event) => onRequestClose?.(event as React.MouseEvent)}
        closeOnOutsideClick={shouldCloseOnOverlayClick}
      >
        {content}
      </Drawer>
    );
  }

  const modalOverlayClassName = classNames(
    'overlay fixed inset-0 z-modal flex flex-col items-center bg-overlay-quaternary-onion',
    !opensOverModal && 'modal-enter',
    modalKindAndSizeToOverlayClassName[kind]?.[size],
    modalKindToOverlayClassName[kind],
    overlayClassName,
  );
  const modalClassName = classNames(
    'modal relative flex max-w-full flex-col items-center border-border-subtlest-secondary bg-background-default antialiased shadow-2 focus:outline-none tablet:border tablet:bg-accent-pepper-subtlest',
    'h-full w-full tablet:h-auto tablet:rounded-16',
    modalKindToClassName[kind],
    modalSizeToClassName[size],
    modalKindAndSizeToClassName[kind]?.[size],
    className,
  );

  return (
    <ReactModal
      overlayClassName={modalOverlayClassName}
      onRequestClose={onRequestClose}
      className={modalClassName}
      shouldCloseOnOverlayClick={shouldCloseOnOverlayClick}
      shouldCloseOnEsc={shouldCloseOnEsc}
      contentRef={setContentRef}
      {...props}
    >
      {content}
    </ReactModal>
  );
}

export const ModalTitle = classed('h1', 'typo-title1 font-bold text-center');
export const ModalSubtitle = classed('strong', 'typo-body font-bold');
export const ModalText = classed('p', 'typo-callout text-text-tertiary');

Modal.Size = ModalSize;
Modal.Kind = ModalKind;
Modal.Header = ModalHeader;
Modal.Body = ModalBody;
Modal.Footer = ModalFooter;
Modal.Sidebar = ModalSidebar;
Modal.Subtitle = ModalSubtitle;
Modal.Text = ModalText;
Modal.Title = ModalTitle;
Modal.StepsWrapper = ModalStepsWrapper;
