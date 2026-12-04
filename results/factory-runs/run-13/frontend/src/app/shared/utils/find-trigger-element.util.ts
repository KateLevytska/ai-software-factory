/** What a trigger is: the button or the link a press lands on. */
const TRIGGER_SELECTOR = 'button, a';

/**
 * The element a menu or a popover opens under: the button or link the event came from. A design
 * system component's host (`ht-button`) has no box of its own, so the event's `currentTarget` would
 * place the panel at the page's corner; the real button inside it is what the panel is aligned to.
 */
export function findTriggerElement(event: Event): EventTarget | null {
  const origin = event.target instanceof Element ? event.target.closest(TRIGGER_SELECTOR) : null;
  return origin ?? event.currentTarget;
}
