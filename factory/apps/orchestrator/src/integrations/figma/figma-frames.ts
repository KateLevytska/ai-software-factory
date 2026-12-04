// A Figma frame as the designer's reference: given a frame link, the module exports its PNG
// and reads its structure (name, size, texts, colours, fonts) from the Figma REST API, keeps
// both beside the project's state, and writes a plain-text summary a task can carry in its
// description — so the designer and the frontend agent read what the design says, and the
// console shows the picture. The product repository is not touched.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const API = 'https://api.figma.com';
const TIMEOUT_MS = 30_000;
const MAX_TEXTS = 40;
const MAX_COLOURS = 12;
const TEXT_LENGTH = 80;
const NODE_DEPTH = 6;
/** How much of a Figma answer an error message keeps. */
const MESSAGE_LENGTH = 200;
const JSON_INDENT = 2;
const BYTE = 255;
const HEX_RADIX = 16;
const PLACEHOLDER_NODE = /:/;
const INDEX_FILE = 'index.json';
const SAFE_ID = /^[A-Za-z0-9_-]+$/;

export interface FrameRef {
  readonly fileKey: string;
  readonly nodeId: string;
  readonly url: string;
}
export interface FrameSummary {
  readonly id: string;
  readonly ref: FrameRef;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly texts: readonly string[];
  readonly colours: readonly string[];
  readonly fonts: readonly string[];
  /** Served path of the PNG. */
  readonly image: string;
  readonly fetchedAt: string;
}
export interface FigmaStatus {
  readonly enabled: boolean;
  readonly token: boolean;
  readonly frames: number;
  readonly lastError: string | null;
}
export interface FigmaFramesOptions {
  readonly token: string | null;
  readonly folder: string;
  readonly scale: number;
  readonly servedPrefix: string;
}

interface Colour {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}
interface Fill {
  readonly type: string;
  readonly color?: Colour;
  readonly visible?: boolean;
}
interface TextStyle {
  readonly fontFamily?: string;
  readonly fontWeight?: number;
  readonly fontSize?: number;
}
interface Node {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly characters?: string;
  readonly absoluteBoundingBox?: { readonly width: number; readonly height: number };
  readonly fills?: readonly Fill[];
  readonly style?: TextStyle;
  readonly children?: readonly Node[];
}
interface Structure {
  readonly texts: string[];
  readonly colours: Map<string, number>;
  readonly fonts: Set<string>;
}

const toHex = (colour: Colour): string =>
  `#${[colour.r, colour.g, colour.b].map(part => Math.round(part * BYTE).toString(HEX_RADIX).padStart(2, '0')).join('')}`;

/** figma.com/design/<key>/<name>?node-id=12-34 → key, 12:34 */
export function parseFrameUrl(url: string): FrameRef {
  const parsed = new URL(url);
  const fileKey = /\/(?:file|design|proto)\/([A-Za-z0-9]+)/.exec(parsed.pathname)?.[1];
  const nodeId = parsed.searchParams.get('node-id')?.replace('-', ':');
  if (!fileKey || !nodeId) {
    throw new Error('a Figma frame link with node-id is needed, e.g. https://www.figma.com/design/<file>/<name>?node-id=1-2');
  }
  return { fileKey, nodeId, url };
}

const describeFont = (style: TextStyle): string =>
  [style.fontFamily, style.fontWeight, style.fontSize ? `${Math.round(style.fontSize)}px` : ''].filter(Boolean).join(' ');

const isVisibleSolid = (fill: Fill): fill is Fill & { color: Colour } =>
  fill.type === 'SOLID' && fill.color !== undefined && fill.visible !== false;

function collectText(node: Node, into: Structure): void {
  const text = node.type === 'TEXT' ? node.characters?.trim() : undefined;
  if (text && into.texts.length < MAX_TEXTS) into.texts.push(text.replace(/\s+/g, ' ').slice(0, TEXT_LENGTH));
  if (node.style?.fontFamily) into.fonts.add(describeFont(node.style));
}

function collectColours(node: Node, into: Structure): void {
  for (const fill of (node.fills ?? []).filter(isVisibleSolid)) {
    const hex = toHex(fill.color);
    into.colours.set(hex, (into.colours.get(hex) ?? 0) + 1);
  }
}

function collect(node: Node, into: Structure): void {
  collectText(node, into);
  collectColours(node, into);
  for (const child of node.children ?? []) collect(child, into);
}

const describeError = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export class FigmaFrames {
  private readonly token: string | null;
  private readonly folder: string;
  private readonly scale: number;
  private readonly servedPrefix: string;
  private lastError: string | null = null;

  constructor(options: FigmaFramesOptions) {
    this.token = options.token;
    this.folder = options.folder;
    this.scale = options.scale;
    this.servedPrefix = options.servedPrefix;
  }

  status(): FigmaStatus {
    return { enabled: this.token !== null, token: this.token !== null, frames: this.list().length, lastError: this.lastError };
  }
  list(): FrameSummary[] {
    return Object.values(this.readIndex());
  }
  /** The PNG of a frame, by its id; null when unknown. */
  file(id: string): string | null {
    const path = join(this.folder, `${id}.png`);
    return SAFE_ID.test(id) && existsSync(path) ? path : null;
  }

  async fetchFrame(url: string): Promise<FrameSummary> {
    if (!this.token) throw new Error('the Figma token is not set');
    const ref = parseFrameUrl(url);
    try {
      const summary = await this.exportFrame(ref);
      this.lastError = null;
      return summary;
    } catch (error) {
      this.lastError = describeError(error);
      throw error;
    }
  }

  /** The reference a task description carries. */
  static describe(frame: FrameSummary): string {
    return [
      `Design reference (Figma): ${frame.name}, ${frame.width}×${frame.height} — ${frame.ref.url}`,
      frame.texts.length > 0 ? `Texts on the screen: ${frame.texts.map(text => `"${text}"`).join(', ')}` : '',
      frame.colours.length > 0 ? `Colours used: ${frame.colours.join(', ')}` : '',
      frame.fonts.length > 0 ? `Type: ${frame.fonts.join('; ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  private async exportFrame(ref: FrameRef): Promise<FrameSummary> {
    const id = `${ref.fileKey}-${ref.nodeId.replace(PLACEHOLDER_NODE, '-')}`;
    const node = encodeURIComponent(ref.nodeId);
    const [nodes, images] = await Promise.all([
      this.get<{ nodes: Record<string, { document: Node }> }>(`/v1/files/${ref.fileKey}/nodes?ids=${node}&depth=${NODE_DEPTH}`),
      this.get<{ images: Record<string, string | null> }>(`/v1/images/${ref.fileKey}?ids=${node}&format=png&scale=${this.scale}`),
    ]);
    const root = nodes.nodes[ref.nodeId]?.document;
    if (!root) throw new Error(`node ${ref.nodeId} not found in file ${ref.fileKey}`);
    const imageUrl = images.images[ref.nodeId];
    if (!imageUrl) throw new Error('Figma did not render the frame');
    await this.download(imageUrl, join(this.folder, `${id}.png`));
    const structure: Structure = { texts: [], colours: new Map(), fonts: new Set() };
    collect(root, structure);
    const summary: FrameSummary = {
      id,
      ref,
      name: root.name,
      width: Math.round(root.absoluteBoundingBox?.width ?? 0),
      height: Math.round(root.absoluteBoundingBox?.height ?? 0),
      texts: structure.texts,
      colours: [...structure.colours.entries()].sort((left, right) => right[1] - left[1]).slice(0, MAX_COLOURS).map(([hex]) => hex),
      fonts: [...structure.fonts].slice(0, MAX_COLOURS),
      image: `${this.servedPrefix}/${id}.png`,
      fetchedAt: new Date().toISOString(),
    };
    const index = this.readIndex();
    index[id] = summary;
    writeFileSync(join(this.folder, INDEX_FILE), `${JSON.stringify(index, null, JSON_INDENT)}\n`);
    return summary;
  }

  private async download(url: string, path: string): Promise<void> {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`image download answered ${response.status}`);
    mkdirSync(this.folder, { recursive: true });
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }

  private async get<T>(path: string): Promise<T> {
    const response = await fetch(API + path, { headers: { 'X-Figma-Token': this.token ?? '' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) {
      const answer = (await response.text()).slice(0, MESSAGE_LENGTH);
      throw new Error(`Figma answered ${response.status} for ${path.split('?')[0]}: ${answer}`);
    }
    return (await response.json()) as T;
  }

  private readIndex(): Record<string, FrameSummary> {
    const path = join(this.folder, INDEX_FILE);
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, FrameSummary>) : {};
  }
}
