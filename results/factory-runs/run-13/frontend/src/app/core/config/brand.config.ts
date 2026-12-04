import { PRODUCT_CONFIG } from './product.config';
import { toPublicUrl } from './to-public-url.util';

const { logo, logoSize, photos } = PRODUCT_CONFIG.brand;

/**
 * The product's brand in the app (FE-UI-03): what the header, the footer and the sign-in pages
 * show. Every value has one home, product.variables.yaml (identity.name, brand.logo,
 * brand.logoSize, brand.photos), read from the generated PRODUCT_CONFIG: no name, path or size is
 * typed here, so the brand the owner approves reaches every screen without a code change. The
 * page's title and icon are the Factory's generated block of index.html, not this config.
 */
export const BRAND_CONFIG = {
  productName: PRODUCT_CONFIG.identity.name,
  logoSrc: toPublicUrl(logo),
  /** The logo file's own size for NgOptimizedImage, read from it by the Factory; CSS sets its height. */
  logoSize,
  /** brand.photos → auth-background: the full-screen photo of the sign-in pages (pattern auth-split). */
  authPhotoSrc: toPublicUrl(photos['auth-background'].file),
  /** Its side kept in view when it is cropped (brand.photos → auth-background → focus). */
  authPhotoFocus: photos['auth-background'].focus,
  /** brand.photos → profile-background: the photo behind the profile page (pattern account-profile). */
  profilePhotoSrc: toPublicUrl(photos['profile-background'].file),
  /** brand.photos → hero-background: the photo of the start page's banner (pattern home-showcase). */
  heroPhotoSrc: toPublicUrl(photos['hero-background'].file),
  /** brand.photos → resource-background: the photo behind a resource's page (pattern resource-details: a hotel, a restaurant). */
  resourcePhotoSrc: toPublicUrl(photos['resource-background'].file),
} as const;
