// An SVG of the brand is a picture, nothing more (S-5, security audit 25.11): the designer and the
// owner write the logo, the favicon and the icons, the console serves them from the API's origin
// and the product from its own. A script, an event handler or an embedded page in one of them
// runs wherever the file is opened directly, so such a file is refused when it is saved.

/** The active content an SVG may not carry, each with what the refusal names. */
const ACTIVE_CONTENT: readonly (readonly [RegExp, string])[] = [
  [/<script\b/i, 'a <script> element'],
  [/<foreignObject\b/i, 'a <foreignObject> (an HTML page inside the picture)'],
  [/<(?:iframe|embed|object)\b/i, 'an embedded document (<iframe>, <embed> or <object>)'],
  [/\son[a-z]+\s*=/i, 'an event handler attribute (onload, onclick, …)'],
  [
    /(?:href|src)\s*=\s*["']?\s*(?:javascript|data:text\/html)/i,
    'a javascript: or data:text/html link',
  ],
  [/(?:href|src)\s*=\s*["']?\s*(?:https?:)?\/\//i, 'a link to another site (an external href)'],
  [/<!ENTITY\b/i, 'an XML entity declaration'],
];

/** What active content an SVG carries, named for a person; empty for a plain picture. */
export function findUnsafeSvgParts(svg: string): string[] {
  return ACTIVE_CONTENT.filter(([pattern]) => pattern.test(svg)).map(([, name]) => name);
}

/** The reason an SVG is refused, or null when it is a plain picture. */
export function describeUnsafeSvg(name: string, svg: string): string | null {
  const parts = findUnsafeSvgParts(svg);
  return parts.length
    ? `${name} is not a plain picture: it carries ${parts.join(', ')}. An SVG of the brand is shapes and styles only.`
    : null;
}
