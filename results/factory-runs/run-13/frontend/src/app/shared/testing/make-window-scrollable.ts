/** What a test learns of a window that a script can scroll. */
export interface ScrollableWindow {
  /** The elements `scrollIntoView` was asked of. */
  readonly scrolledIntoView: readonly Element[];
  /** Every element `focus()` was called on, with the options it was given. */
  readonly focused: readonly { readonly element: Element; readonly options?: FocusOptions }[];
  /** Where each `scrollTo` put the window. */
  readonly scrollCalls: readonly ScrollToOptions[];
  /** How far the window is scrolled now. */
  readScrollTop(): number;
  /** Gives the window and its methods back as they were. */
  stop(): void;
}

type Method = (this: unknown, ...args: unknown[]) => unknown;

function readMethod(target: object, name: string): Method {
  return Object.getOwnPropertyDescriptor(target, name)?.value as Method;
}

/** Puts `replacement` in place of a method and returns what puts the original back. */
function replaceMethod(target: object, name: string, replacement: Method): () => void {
  const original = Object.getOwnPropertyDescriptor(target, name);
  Object.defineProperty(target, name, { value: replacement, configurable: true, writable: true });
  return () => {
    if (original) Object.defineProperty(target, name, original);
    else Reflect.deleteProperty(target, name);
  };
}

/**
 * A window that a script can scroll, as a browser's is: the test browser has no layout, so nothing
 * scrolls. Here `scrollIntoView` of any element, and `focus()` without `preventScroll`, carry the window
 * to `jumpTo` — what a browser does when it brings the element into view — and `scrollTo` puts it where it
 * is told. A test of "the page does not move" asserts `readScrollTop()` afterwards. The window starts at
 * the top.
 */
export function makeWindowScrollable(jumpTo: number): ScrollableWindow {
  const scrolledIntoView: Element[] = [];
  const focused: { element: Element; options?: FocusOptions }[] = [];
  const scrollCalls: ScrollToOptions[] = [];
  let scrollTop = 0;
  const moveTo = (top: number): void => {
    scrollTop = top;
    Object.defineProperty(window, 'scrollX', { value: 0, configurable: true });
    Object.defineProperty(window, 'scrollY', { value: top, configurable: true });
  };
  moveTo(0);
  const focusElement = readMethod(HTMLElement.prototype, 'focus');

  const restores = [
    replaceMethod(Element.prototype, 'scrollIntoView', function (this: unknown) {
      scrolledIntoView.push(this as Element);
      moveTo(jumpTo);
    }),
    replaceMethod(HTMLElement.prototype, 'focus', function (this: unknown, ...args: unknown[]) {
      const options = args[0] as FocusOptions | undefined;
      focused.push({ element: this as Element, options });
      if (!options?.preventScroll) moveTo(jumpTo);
      return focusElement.apply(this, args);
    }),
    replaceMethod(window, 'scrollTo', function (...args: unknown[]) {
      const options = args[0] as ScrollToOptions;
      scrollCalls.push(options);
      moveTo(options.top ?? 0);
    }),
  ];

  return {
    scrolledIntoView,
    focused,
    scrollCalls,
    readScrollTop: () => scrollTop,
    stop: () => {
      restores.forEach(restore => restore());
      moveTo(0);
    },
  };
}
