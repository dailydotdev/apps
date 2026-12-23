import React, {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { HoverCardContentProps } from '@radix-ui/react-hover-card';
import { Root, Trigger, Portal, Content } from '@radix-ui/react-hover-card';
import { Slot } from '@radix-ui/react-slot';

type HoverCardProps = HoverCardContentProps & {
  appendTo?: Element | DocumentFragment;
  trigger?: React.ReactNode;
  alignOffset?: number;
  sideOffset?: number;
  openDelay?: number;
};

const triggerEvents = [
  'onPointerEnter',
  'onPointerLeave',
  'onFocus',
  'onBlur',
  'onTouchStart',
] as const;

type TriggerEvent = (typeof triggerEvents)[number];
type TriggerHandler = (event: React.SyntheticEvent) => void;
type TriggerHandlers = Partial<Record<TriggerEvent, TriggerHandler>>;

// What a mouse or a keyboard does first to a trigger it is about to open.
// Radix ignores touch on hover cards.
const isArmingEvent = (name: TriggerEvent, event: React.SyntheticEvent) =>
  name === 'onFocus' ||
  (name === 'onPointerEnter' &&
    (event as React.PointerEvent).pointerType !== 'touch');

type TriggerBridgeProps = TriggerHandlers & {
  element: HTMLElement;
  onRender: (handlers: TriggerHandlers) => void;
};

/**
 * Stands in for the trigger inside Radix: it renders nothing, reports the real
 * element as its own, and hands Radix's trigger handlers to `HoverCard`,
 * which owns that element.
 */
const TriggerBridge = React.forwardRef<HTMLElement, TriggerBridgeProps>(
  function TriggerBridge({ element, onRender, ...props }, ref) {
    useImperativeHandle(ref, () => element, [element]);

    useLayoutEffect(() => {
      onRender(
        Object.fromEntries(
          triggerEvents.map((name) => [name, props[name]]),
        ) as TriggerHandlers,
      );
    });

    return null;
  },
);

/**
 * Feeds show a hover card trigger on most cards and open a few, so Radix
 * mounts for a trigger on the first event that could open it. That event is
 * replayed once Radix is there.
 */
const HoverCard = ({
  children,
  appendTo,
  trigger,
  openDelay = 200,
  ...props
}: HoverCardProps) => {
  const [open, setOpen] = useState(false);
  // Set once the card is armed, and from then on when the trigger remounts.
  const [element, setElement] = useState<HTMLElement | null>(null);
  const elementRef = useRef<HTMLElement | null>(null);
  const isArmed = useRef(false);
  const radixHandlers = useRef<TriggerHandlers | null>(null);
  const pendingEvents = useRef<[TriggerEvent, React.SyntheticEvent][]>([]);

  const triggerRef = useCallback((node: HTMLElement | null) => {
    if (!node) {
      return;
    }

    elementRef.current = node;
    if (isArmed.current) {
      setElement(node);
    }
  }, []);

  const handlers = useMemo(
    () =>
      Object.fromEntries(
        triggerEvents.map((name): [TriggerEvent, TriggerHandler] => [
          name,
          (event) => {
            if (radixHandlers.current) {
              radixHandlers.current[name]?.(event);
              return;
            }

            if (!isArmingEvent(name, event) && !pendingEvents.current.length) {
              return;
            }

            pendingEvents.current.push([name, event]);
            isArmed.current = true;
            setElement(elementRef.current);
          },
        ]),
      ) as TriggerHandlers,
    [],
  );

  const onRender = useCallback((current: TriggerHandlers) => {
    radixHandlers.current = current;
    pendingEvents.current
      .splice(0)
      .forEach(([name, event]) => current[name]?.(event));
  }, []);

  return (
    <>
      <Slot ref={triggerRef} {...handlers}>
        {trigger}
      </Slot>
      {!!element && (
        <Root open={open} onOpenChange={setOpen} openDelay={openDelay}>
          <Trigger asChild>
            <TriggerBridge element={element} onRender={onRender} />
          </Trigger>
          <Portal container={appendTo || globalThis?.document?.body}>
            <Content
              {...props}
              className="z-modal"
              collisionPadding={{ top: 75 }}
            >
              {children}
            </Content>
          </Portal>
        </Root>
      )}
    </>
  );
};

export default HoverCard;
