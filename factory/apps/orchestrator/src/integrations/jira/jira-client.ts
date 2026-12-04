// Jira Cloud REST v3 (basic auth with an API token). Only what the import needs: a JQL
// search and a comment. Descriptions arrive as Atlassian Document Format; they are
// flattened to plain lines so acceptance criteria can be read from them.
const TIMEOUT_MS = 20_000;
const PAGE_SIZE = 50;
/** How much of a Jira answer an error message keeps. */
const MESSAGE_LENGTH = 300;
const FIELDS = 'summary,description,labels,issuetype,status,priority';

export interface JiraIssue {
  readonly key: string;
  readonly summary: string;
  readonly description: string;
  readonly labels: readonly string[];
  readonly type: string;
  readonly status: string;
  readonly priority: string | null;
  readonly url: string;
}
export interface JiraCredentials {
  readonly site: string;
  readonly email: string;
  readonly token: string;
}

interface Adf {
  readonly type?: string;
  readonly text?: string;
  readonly content?: readonly Adf[];
  readonly attrs?: Readonly<Record<string, unknown>>;
}
interface RawIssue {
  readonly key: string;
  readonly fields: Readonly<Record<string, unknown>>;
}
interface SearchPage {
  readonly issues?: readonly RawIssue[];
  readonly nextPageToken?: string;
}

const trimLines = (text: string): string => text.replace(/\n+$/, '');
const stripExtraBlankLines = (text: string): string => text.replace(/\n{3,}/g, '\n\n').trim();

/** One ADF node → text; the renderers of the node kinds that carry structure. */
const RENDERERS: Readonly<Record<string, (node: Adf, inner: string) => string>> = {
  text: node => node.text ?? '',
  hardBreak: () => '\n',
  paragraph: (_node, inner) => `${inner}\n`,
  heading: (_node, inner) => `\n${inner}\n`,
  listItem: (_node, inner) => `- ${trimLines(inner)}\n`,
  taskItem: (node, inner) => `[${node.attrs?.['state'] === 'DONE' ? 'x' : ' '}] ${trimLines(inner)}\n`,
  codeBlock: (_node, inner) => `${inner}\n`,
  mention: node => String(node.attrs?.['text'] ?? ''),
};

const renderNode = (node: Adf): string => {
  const inner = (node.content ?? []).map(renderNode).join('');
  const render = RENDERERS[node.type ?? ''];
  return render ? render(node, inner) : inner;
};

/** ADF → lines: paragraphs and headings on their own lines, list items as "- …", task items as "[ ] …". */
export function adfToText(node: Adf | null | undefined): string {
  return node ? stripExtraBlankLines(renderNode(node)) : '';
}

const nameOf = (value: unknown): string | null =>
  value && typeof value === 'object' && 'name' in value ? String((value as { name: unknown }).name) : null;

const toIssue = (site: string, raw: RawIssue): JiraIssue => ({
  key: raw.key,
  summary: String(raw.fields['summary'] ?? ''),
  description: adfToText(raw.fields['description'] as Adf | null),
  labels: Array.isArray(raw.fields['labels']) ? raw.fields['labels'].map(String) : [],
  type: nameOf(raw.fields['issuetype']) ?? '',
  status: nameOf(raw.fields['status']) ?? '',
  priority: nameOf(raw.fields['priority']),
  url: `${site}/browse/${raw.key}`,
});

export class JiraClient {
  private readonly credentials: JiraCredentials;
  constructor(credentials: JiraCredentials) {
    this.credentials = credentials;
  }

  async search(jql: string, limit = PAGE_SIZE): Promise<JiraIssue[]> {
    const issues: JiraIssue[] = [];
    let nextPageToken: string | undefined;
    do {
      const page = await this.searchPage(jql, limit - issues.length, nextPageToken);
      issues.push(...(page.issues ?? []).map(raw => toIssue(this.credentials.site, raw)));
      nextPageToken = page.nextPageToken;
    } while (nextPageToken && issues.length < limit);
    return issues;
  }

  async comment(key: string, text: string): Promise<void> {
    const content = text
      .split('\n')
      .map(line => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] }));
    const body = { body: { type: 'doc', version: 1, content } };
    await this.request(`/rest/api/3/issue/${encodeURIComponent(key)}/comment`, { method: 'POST', body: JSON.stringify(body) });
  }

  private async searchPage(jql: string, maxResults: number, nextPageToken?: string): Promise<SearchPage> {
    const url = new URL('/rest/api/3/search/jql', this.credentials.site);
    url.searchParams.set('jql', jql);
    url.searchParams.set('maxResults', String(Math.min(PAGE_SIZE, maxResults)));
    url.searchParams.set('fields', FIELDS);
    if (nextPageToken) url.searchParams.set('nextPageToken', nextPageToken);
    const response = await this.request(url.pathname + url.search, {});
    return (await response.json()) as SearchPage;
  }

  private async request(path: string, init: RequestInit): Promise<Response> {
    const token = Buffer.from(`${this.credentials.email}:${this.credentials.token}`).toString('base64');
    const response = await fetch(new URL(path, this.credentials.site), {
      ...init,
      headers: { authorization: `Basic ${token}`, accept: 'application/json', 'content-type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      const answer = (await response.text()).slice(0, MESSAGE_LENGTH);
      throw new Error(`Jira answered ${response.status} for ${path.split('?')[0]}: ${answer}`);
    }
    return response;
  }
}
