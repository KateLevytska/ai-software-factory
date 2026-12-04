/** API paths of the admin's photos (ApiContract): a photo is uploaded first, then its smaller widths, and the record's save names it. */
export enum AdminPhotosEndpoint {
  Upload = '/admin/photos',
  Rendition = '/admin/photos/{photoId}/renditions/{size}',
}
