export declare const NODE_REQUIREMENT: string;
export declare function parseVersion(version: string): [number, number, number] | null;
export declare function satisfiesNode(version: string): boolean;
export declare function nodeCandidates(options?: {
  env?: NodeJS.ProcessEnv;
  home?: string;
}): { path: string; version: string | null }[];
export declare function findNode(options?: {
  env?: NodeJS.ProcessEnv;
  home?: string;
  exists?: (path: string) => boolean;
  versionOf?: (path: string) => string | null;
}): { path: string; version: string } | null;
export declare function pathWithNode(nodePath: string, path?: string): string;
export declare function ensureNode(label: string): void;
