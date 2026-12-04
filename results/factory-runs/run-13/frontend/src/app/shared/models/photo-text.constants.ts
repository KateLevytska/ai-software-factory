/** What a person reads about a photo's types and limit, written once for every place that names them (FE-CQ-17), in the language of `identity.locale`. */
export const PHOTO_TEXT = {
  hint: (formats: string, limit: string): string => `${formats}, до ${limit}`,
  tooLarge: (limit: string): string => `Фото до ${limit} — оберіть менше або зменште його`,
  uploadFailed: 'Не вдалося завантажити фото — спробуйте ще раз або оберіть інше',
  saved: (number: number): string => `Фото ${number}`,
  wrongType: (formats: string): string => `Фото має бути у форматі ${formats} — оберіть інший файл`,
} as const;
