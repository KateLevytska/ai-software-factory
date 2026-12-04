import { describe, it, expect, afterEach } from 'vitest';
import { loadStylesheet } from './load-stylesheet.util';

const HREF = 'https://fonts.googleapis.com/css2?family=Lora:wght@400&display=swap';
const findLinks = () =>
  Array.from(document.head.querySelectorAll('link')).filter(
    link => link.getAttribute('href') === HREF
  );

describe('loadStylesheet', () => {
  afterEach(() => findLinks().forEach(link => link.remove()));

  it('adds the stylesheet to the head once', () => {
    loadStylesheet(document, HREF);
    loadStylesheet(document, HREF);
    expect(findLinks().length).toBe(1);
    expect(findLinks()[0]?.rel).toBe('stylesheet');
  });
});
