const STYLESHEET = 'stylesheet';

/** Adds a stylesheet to the page's head once: a second call with the same address adds nothing. */
export function loadStylesheet(page: Document, href: string): void {
  const loaded = Array.from(page.head.querySelectorAll<HTMLLinkElement>('link')).some(
    link => link.rel === STYLESHEET && link.getAttribute('href') === href
  );
  if (loaded) return;
  const link = page.createElement('link');
  link.rel = STYLESHEET;
  link.href = href;
  page.head.append(link);
}
