// What the API answers for a stored file: its URL under the API's public address (the database
// keeps the key, never the URL).

/** The path files are served on (`GET /files/{key}`). */
const FILES_PATH = '/files';

export function buildFileUrl(publicUrl: string, key: string): string {
  return `${publicUrl.replace(/\/$/, '')}${FILES_PATH}/${key}`;
}
