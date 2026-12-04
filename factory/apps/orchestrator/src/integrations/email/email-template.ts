// The HTML of a Factory message: one card with the task, its state and the reason, and a
// button to the console. Inline styles only (mail clients drop stylesheets); the same words
// as the plain-text version, which stays for Telegram and clients without HTML.
import { TaskState } from '../../../../../packages/contracts/src/index.ts';

export interface MessageView {
  /** "F-12 Login page" or "Factory". */
  readonly title: string;
  /** "is done", "paused itself". */
  readonly verb: string;
  readonly role: string | null;
  readonly state: string | null;
  readonly why: string | null;
  readonly consoleUrl: string | null;
}

const BRAND = 'AI Software Factory';
/** The state's colour pair: text on a soft background (the console's -soft tokens). */
const STATE_COLOURS: Readonly<Record<string, { readonly text: string; readonly soft: string }>> = {
  [TaskState.Done]: { text: '#7ee2a8', soft: '#123524' },
  [TaskState.Failed]: { text: '#ff8a8a', soft: '#3d1a1f' },
  [TaskState.Blocked]: { text: '#ff8a8a', soft: '#3d1a1f' },
  [TaskState.Waiting]: { text: '#ffd166', soft: '#3d2f10' },
  [TaskState.Rework]: { text: '#ffd166', soft: '#3d2f10' },
};
const DEFAULT_COLOURS = { text: '#c7d2e6', soft: '#1b2740' };
/** Dark navy: the card and the button on a near-black blue, light type. */
const PALETTE = {
  canvas: '#0f1a2e',
  background: '#070d18',
  text: '#e8edf5',
  secondary: '#9aa8bf',
  border: '#22314d',
  brand: '#ffffff',
  accent: '#4f8cff',
  inverse: '#ffffff',
  header: '#0a1424',
};

const escape = (text: string): string =>
  text.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch);

const badge = (state: string): string => {
  const colours = STATE_COLOURS[state] ?? DEFAULT_COLOURS;
  return `<span style="display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:600;letter-spacing:.02em;color:${colours.text};background:${colours.soft};">${escape(state.replace(/_/g, ' '))}</span>`;
};

const button = (url: string): string =>
  `<a href="${escape(url)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:${PALETTE.accent};color:${PALETTE.inverse};font-weight:600;text-decoration:none;">Open in console</a>`;

const row = (label: string, value: string): string =>
  `<tr><td style="padding:4px 12px 4px 0;color:${PALETTE.secondary};font-size:13px;white-space:nowrap;vertical-align:top;">${escape(label)}</td><td style="padding:4px 0;font-size:14px;color:${PALETTE.text};">${value}</td></tr>`;

export function renderHtml(view: MessageView): string {
  const rows = [
    view.role ? row('Role', escape(view.role)) : '',
    view.state ? row('State', badge(view.state)) : '',
    view.why ? row('Why', escape(view.why)) : '',
  ].join('');
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:${PALETTE.background};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${PALETTE.text};">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:${PALETTE.canvas};border:1px solid ${PALETTE.border};border-radius:12px;overflow:hidden;">
<tr><td style="padding:16px 24px;background:${PALETTE.header};border-bottom:1px solid ${PALETTE.border};font-size:15px;font-weight:600;"><span style="color:${PALETTE.brand};">AI</span> <span style="color:${PALETTE.accent};">Factory</span></td></tr>
<tr><td style="padding:24px;">
<p style="margin:0 0 4px;font-size:13px;color:${PALETTE.secondary};">${escape(view.verb)}</p>
<h1 style="margin:0 0 16px;font-size:20px;font-weight:600;line-height:1.3;color:${PALETTE.text};">${escape(view.title)}</h1>
${rows ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 20px;">${rows}</table>` : ''}
${view.consoleUrl ? button(view.consoleUrl) : ''}
</td></tr>
<tr><td style="padding:12px 24px;border-top:1px solid ${PALETTE.border};font-size:12px;color:${PALETTE.secondary};">${BRAND} · this message was sent because of an event in the Factory's log.</td></tr>
</table></td></tr></table></body></html>`;
}

export function renderText(view: MessageView): string {
  const lines = [
    `${view.title} ${view.verb}${view.why ? `: ${view.why}` : ''}.`,
    view.role ? `Role: ${view.role}` : '',
    view.state ? `State: ${view.state}` : '',
    view.consoleUrl ?? '',
  ];
  return lines.filter(Boolean).join('\n');
}
