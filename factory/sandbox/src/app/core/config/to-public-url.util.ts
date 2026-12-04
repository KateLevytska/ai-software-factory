/** The folder of the product repository whose files the app serves from its root. */
const PUBLIC_FOLDER = 'frontend/public';

/**
 * A brand file as product.variables.yaml names it (`frontend/public/brand/logo.svg`), as the app
 * serves it (`/brand/logo.svg`): the code reads the file from PRODUCT_CONFIG.brand, never types it.
 */
export const toPublicUrl = (file: string): string =>
  file.startsWith(`${PUBLIC_FOLDER}/`) ? file.slice(PUBLIC_FOLDER.length) : file;
