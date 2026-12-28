import type { CSSProperties, ReactElement, ReactNode } from 'react';
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import classNames from 'classnames';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../dropdown/DropdownMenu';
import { ArrowIcon, VIcon } from '../icons';
import styles from './Dropdown.module.css';
import { usePrevious, useViewSize, ViewSize } from '../../hooks';
import useFeedInfiniteScroll from '../../hooks/feed/useFeedInfiniteScroll';
import { ListDrawer } from '../drawers/ListDrawer';
import type { SelectParams } from '../drawers/common';
import { RootPortal } from '../tooltips/Portal';
import type { DrawerProps } from '../drawers';
import { Button, ButtonSize, ButtonVariant } from '../buttons/Button';
import type { IconProps } from '../Icon';
import { IconSize } from '../Icon';
import { Loader } from '../Loader';

export interface DropdownClassName {
  container?: string;
  menu?: string;
  label?: string;
  chevron?: string;
  indicator?: string;
  button?: string;
  item?: string;
}

export interface DropdownProps {
  icon?: ReactNode;
  shouldIndicateSelected?: boolean;
  className?: DropdownClassName;
  style?: CSSProperties;
  buttonAriaLabel?: string;
  selectedIndex: number;
  options: string[];
  onChange: (value: string, index: number) => unknown;
  buttonSize?: ButtonSize;
  buttonVariant?: ButtonVariant;
  scrollable?: boolean;
  renderItem?: (value: string, index: number) => ReactNode;
  placeholder?: string;
  iconOnly?: boolean;
  drawerProps?: Omit<DrawerProps, 'children' | 'onClose'>;
  openFullScreen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  valid?: boolean;
  hint?: string;
  fetchNextPage?: () => Promise<unknown>;
  canFetchMore?: boolean;
  isFetchingNextPage?: boolean;
}

export function Dropdown({
  icon,
  className = {},
  selectedIndex,
  options,
  onChange,
  buttonAriaLabel,
  onOpenChange,
  shouldIndicateSelected,
  buttonSize = ButtonSize.Large,
  buttonVariant = ButtonVariant.Float,
  scrollable = false,
  renderItem,
  placeholder = '',
  iconOnly,
  drawerProps,
  openFullScreen,
  disabled,
  valid,
  hint,
  fetchNextPage,
  canFetchMore = false,
  isFetchingNextPage,
  ...props
}: DropdownProps): ReactElement {
  const id = useId();
  const isMobile = useViewSize(ViewSize.MobileL);
  const [isVisible, setVisibility] = useState(false);
  const wasVisible = usePrevious(`${isVisible}`);
  const triggerRef = useRef<HTMLAnchorElement | HTMLButtonElement>(null);

  useEffect(() => {
    onOpenChange?.(isVisible);
  }, [isVisible, onOpenChange]);

  const handleMenuTrigger = (): void => {
    setVisibility(!isVisible);
  };

  const handleChange = ({ value, index }: SelectParams): void => {
    onChange(value, index);
  };

  const handleKeyboard = (event: React.KeyboardEvent): void => {
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        setVisibility(!isVisible);
        break;
      case 'Escape':
        if (isVisible) {
          setVisibility(false);
        }
        break;
      default:
        break;
    }
  };

  const infiniteScrollRef = useFeedInfiniteScroll({
    fetchPage: fetchNextPage ?? (() => {}),
    canFetchMore: canFetchMore && !isFetchingNextPage,
  });

  const fullScreen = openFullScreen ?? isMobile;

  useLayoutEffect(() => {
    if (wasVisible === 'true' && !isVisible) {
      triggerRef?.current?.focus?.();
    }
  }, [isVisible, wasVisible]);

  const renderButton = () => (
    <Button
      type="button"
      ref={triggerRef}
      variant={buttonVariant}
      size={buttonSize}
      disabled={disabled}
      className={classNames(
        'group flex items-center font-normal text-text-secondary typo-body hover:bg-surface-hover hover:text-text-primary',
        // `!pl-4 !pr-2.5` overrides the Button's built-in Large padding (px-6)
        // so the value lines up with the other fields' 16px text inset and the
        // chevron sits tight to the right edge instead of floating 24px in.
        // Icon-only triggers have no label/chevron, so this value-field padding
        // would only push the icon off-center — skip it and let the consumer
        // size the square button.
        iconOnly ? 'justify-center' : 'w-full !pl-4 !pr-2.5',
        className?.button,
      )}
      onClick={fullScreen ? handleMenuTrigger : undefined}
      onKeyDown={handleKeyboard}
      tabIndex={0}
      aria-label={buttonAriaLabel}
      aria-haspopup="true"
      aria-expanded={isVisible}
      aria-controls={(() => {
        if (!isVisible) {
          return undefined;
        }
        return fullScreen ? id : `${id}-content`;
      })()}
      icon={
        icon
          ? React.cloneElement(icon as ReactElement<IconProps>, {
              'aria-hidden': true,
              role: 'presentation',
              secondary:
                (icon as ReactElement<IconProps>).props.secondary ?? isVisible,
            })
          : undefined
      }
    >
      {iconOnly ? null : (
        <>
          <span
            className={classNames(
              'mr-2 min-w-0 flex-1 truncate text-left',
              className.label,
            )}
          >
            {selectedIndex >= 0 ? options[selectedIndex] : placeholder}
          </span>
          <ArrowIcon
            size={IconSize.Size16}
            className={classNames(
              'ml-auto shrink-0 text-text-quaternary transition-transform group-hover:text-text-primary',
              isVisible ? 'rotate-0' : 'rotate-180',
              styles.chevron,
              className.chevron,
            )}
          />
        </>
      )}
    </Button>
  );

  return (
    <div
      className={classNames(
        styles.dropdown,
        iconOnly && styles.iconOnly,
        className.container,
        disabled && 'cursor-not-allowed',
      )}
      {...props}
    >
      {fullScreen ? (
        <>
          {renderButton()}
          <RootPortal>
            <ListDrawer
              drawerProps={{
                ...drawerProps,
                isOpen: isVisible,
                onClose: () => setVisibility(false),
                title: drawerProps?.title ? (
                  <>
                    <Button
                      size={ButtonSize.Small}
                      className="mr-2"
                      aria-label="Go back"
                      icon={<ArrowIcon className="-rotate-90" secondary />}
                      onClick={handleMenuTrigger}
                    />
                    {drawerProps.title}
                  </>
                ) : null,
              }}
              options={options}
              customItem={renderItem}
              selected={selectedIndex}
              onSelectedChange={handleChange}
              shouldIndicateSelected={shouldIndicateSelected}
              fetchNextPage={fetchNextPage}
              canFetchMore={canFetchMore}
              isFetchingNextPage={isFetchingNextPage}
            />
          </RootPortal>
        </>
      ) : (
        <DropdownMenu open={isVisible} onOpenChange={setVisibility}>
          <DropdownMenuTrigger asChild>{renderButton()}</DropdownMenuTrigger>
          <DropdownMenuContent
            id={`${id}-content`}
            variant="field"
            className={classNames(
              'overflow-hidden',
              className.menu || 'menu-primary',
              {
                scrollable,
              },
            )}
          >
            {options.map((option, index) => (
              <DropdownMenuItem
                key={option}
                onClick={(event) => {
                  const buttonEvent =
                    event as unknown as React.MouseEvent<HTMLButtonElement>;
                  handleChange({
                    value: option,
                    index,
                    event: buttonEvent,
                  });
                }}
                className={classNames(styles.item, className?.item)}
              >
                <div className="inline-flex flex-1 items-center gap-2">
                  {renderItem ? renderItem(option, index) : option}
                  {shouldIndicateSelected && selectedIndex === index && (
                    <VIcon
                      className={classNames('ml-auto', className.indicator)}
                      secondary
                    />
                  )}
                </div>
              </DropdownMenuItem>
            ))}
            {fetchNextPage && (
              <div
                ref={infiniteScrollRef}
                className="pointer-events-none h-px w-px opacity-0"
              />
            )}
            {isFetchingNextPage && <Loader className="mx-auto my-2" />}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {!!hint && (
        <div
          role={valid === false ? 'alert' : undefined}
          className={classNames(
            'mt-1 flex items-center gap-1 px-2 typo-caption1',
            valid === false ? 'text-status-error' : 'text-text-quaternary',
          )}
        >
          {hint}
        </div>
      )}
    </div>
  );
}
