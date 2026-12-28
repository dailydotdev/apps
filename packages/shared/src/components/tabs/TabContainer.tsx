import type { CSSProperties, ReactElement, ReactNode } from 'react';
import React, {
  createElement,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import { useSwipeable } from 'react-swipeable';
import { swipe } from '../shell/constants';
import type { AllowedTabTags, TabListProps } from './TabList';
import TabList from './TabList';
import type { RenderTab } from './common';

const getRouterPathname = (path?: string): string => path?.split('?')[0] ?? '';

export interface TabProps<T extends string> {
  children?: ReactNode;
  label: T;
  hint?: ReactNode;
  className?: string;
  style?: CSSProperties;
  showHeader?: boolean;
  url?: string;
}

export const Tab = <T extends string>({
  children,
  className,
  style,
}: TabProps<T>): ReactElement =>
  !className && !style ? (
    <>{children}</>
  ) : (
    <div className={className} style={style}>
      {children}
    </div>
  );

interface ClassName {
  container?: string;
  header?: string;
}

export interface TabContainerProps<T extends string = string> {
  children?: ReactElement<TabProps<T>>[];
  className?: ClassName;
  controlledActive?: T;
  onActiveChange?: (
    active: T,
    event?: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>,
  ) => boolean | void;
  renderTab?: RenderTab;
  shouldFocusTabOnChange?: boolean;
  shouldMountInactive?: boolean;
  showBorder?: boolean;
  showHeader?: boolean;
  style?: CSSProperties;
  shallow?: boolean;
  swipeable?: boolean;
  tabListProps?: Pick<
    TabListProps,
    'className' | 'autoScrollActive' | 'dragScroll' | 'variant'
  >;
  tabTag?: AllowedTabTags;
  extraHeaderContent?: ReactNode;
}

export function TabContainer<T extends string = string>({
  children,
  className = {},
  controlledActive,
  onActiveChange,
  renderTab,
  shouldFocusTabOnChange = false,
  shouldMountInactive = false,
  showBorder = true,
  showHeader = true,
  style,
  shallow = false,
  swipeable = false,
  tabListProps = {},
  tabTag,
  extraHeaderContent,
}: TabContainerProps<T>): ReactElement {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const tabs = useMemo(() => (children ?? []).filter(Boolean), [children]);
  const currentPath = getRouterPathname(router.asPath || router.pathname);

  const [active, setActive] = useState(() => {
    if (!tabs.length) {
      return '' as T;
    }

    const defaultLabel = tabs[0].props.label;

    if (tabs[0].props.url) {
      const matchingChild = tabs.find((c) => c.props.url === currentPath);
      return matchingChild ? matchingChild.props.label : defaultLabel;
    }

    return defaultLabel;
  });

  const currentActive = controlledActive ?? active;

  const navigateToUrl = useCallback(
    (url: string) => {
      router.push(url, undefined, { shallow });
    },
    [router, shallow],
  );

  const onClick: TabListProps['onClick'] = (label, event) => {
    const child = tabs.find((c) => c.props.label === label);
    setActive(label as T);
    const shouldChange = onActiveChange?.(label as T, event);

    // evaluate !== false due to backwards compatibility with implementations that return undefined
    if (shouldChange !== false) {
      setTimeout(() => {
        if (shouldFocusTabOnChange && containerRef?.current) {
          const [firstChild] = containerRef.current.children;
          if (firstChild instanceof HTMLElement) {
            firstChild.focus();
          }
        }
      }, 0);

      if (child?.props?.url) {
        navigateToUrl(child.props.url);
      }
    }
  };

  const labels = useMemo(() => tabs.map((c) => c.props.label), [tabs]);

  const navigateTab = useCallback(
    (direction: 'next' | 'previous') => {
      const currentIndex = labels.indexOf(currentActive);
      const nextIndex =
        direction === 'next' ? currentIndex + 1 : currentIndex - 1;

      if (nextIndex < 0 || nextIndex >= labels.length) {
        return;
      }

      const nextChild = tabs[nextIndex];
      if (!nextChild) {
        return;
      }

      const nextLabel = nextChild.props.label;
      setActive(nextLabel);
      onActiveChange?.(nextLabel, undefined);

      if (nextChild.props.url) {
        navigateToUrl(nextChild.props.url);
      }
    },
    [tabs, currentActive, labels, navigateToUrl, onActiveChange],
  );

  // The axis locks on the first movement; only a horizontal gesture that
  // stays inside the cone can change the tab, by distance or by speed.
  const swipeAxis = useRef<'x' | 'y' | null>(null);
  const swipeHandlers = useSwipeable({
    onSwipeStart: () => {
      swipeAxis.current = null;
    },
    onSwiping: ({ absX, absY }) => {
      if (swipeAxis.current || Math.max(absX, absY) < swipe.lockDistance) {
        return;
      }

      swipeAxis.current = absX > absY ? 'x' : 'y';
    },
    onSwiped: ({ deltaX, absX, absY, velocity }) => {
      const axis = swipeAxis.current;
      swipeAxis.current = null;

      if (axis !== 'x') {
        return;
      }

      const inCone = absX > swipe.coneRatio * absY;
      const farEnough = absX > swipe.commitDistance;
      const fastEnough =
        velocity > swipe.velocity && absX > swipe.velocityDistance;

      if (!inCone || (!farEnough && !fastEnough)) {
        return;
      }

      navigateTab(deltaX < 0 ? 'next' : 'previous');
    },
    trackTouch: true,
    delta: swipe.lockDistance,
  });

  const isTabActive = ({
    props: { url, label },
  }: ReactElement<TabProps<T>>) => {
    if (controlledActive) {
      return label === currentActive;
    }

    if (url) {
      return currentPath === url;
    }

    return label === currentActive;
  };

  const renderSingleComponent = () => {
    if (!shouldMountInactive) {
      const child = tabs.find(isTabActive);

      if (!child) {
        return null;
      }

      return createElement(child.type, child.props);
    }

    return null;
  };

  const render = !shouldMountInactive
    ? renderSingleComponent()
    : tabs.map((child, i) =>
        createElement<TabProps<T>>(child.type, {
          ...child.props,
          key: child.key || child.props.label || i,
          style: isTabActive(child)
            ? child.props.style
            : { ...child.props.style, display: 'none' },
        }),
      );

  if (!showHeader) {
    return <>{render}</>;
  }

  return (
    <div
      className={classNames('flex flex-col', className?.container)}
      ref={containerRef}
      style={style}
    >
      <header
        className={classNames(
          'flex flex-row',
          className?.header,
          showBorder &&
            'border-b border-border-subtlest-tertiary bg-background-default tablet:bg-[unset]',
        )}
      >
        <TabList<T>
          items={tabs.map(({ props }) => ({
            label: props.label,
            url: props.url,
            hint: props.hint,
          }))}
          renderTab={renderTab}
          onClick={onClick}
          active={currentActive}
          className={tabListProps?.className}
          autoScrollActive={tabListProps?.autoScrollActive}
          dragScroll={tabListProps?.dragScroll}
          variant={tabListProps?.variant}
          tag={tabTag}
        />
        {extraHeaderContent}
      </header>
      <div
        {...(swipeable
          ? {
              ...swipeHandlers,
              'data-swipe-tabs': true,
              'data-swipe-first': currentActive === labels[0],
              'data-swipe-last': currentActive === labels[labels.length - 1],
            }
          : {})}
        className={classNames(swipeable && 'touch-pan-y touch-pinch-zoom')}
      >
        {render}
      </div>
    </div>
  );
}

export default TabContainer;
