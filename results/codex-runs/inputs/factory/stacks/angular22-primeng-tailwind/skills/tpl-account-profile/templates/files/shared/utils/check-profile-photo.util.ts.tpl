import { PROFILE_PHOTO_CONFIG } from '@shared/config/profile-photo.config';
import { PhotoProblem } from '@shared/models/photo-problem.enum';

/** What is wrong with a chosen photo, or null when it may be sent (DEF-ACC-11). */
export function checkProfilePhoto(file: Pick<File, 'type' | 'size'>): PhotoProblem | null {
  if (!PROFILE_PHOTO_CONFIG.types.some(type => type === file.type)) return PhotoProblem.Type;
  return file.size > PROFILE_PHOTO_CONFIG.maxBytes ? PhotoProblem.Size : null;
}
