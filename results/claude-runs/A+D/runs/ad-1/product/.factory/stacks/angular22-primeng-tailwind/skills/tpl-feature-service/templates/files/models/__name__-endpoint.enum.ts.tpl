/**
 * API paths for __name__, written as the ApiContract writes them (`/hotels/{id}`); services build a
 * URL only from these with buildApiPath, and the app's interceptor adds the base URL (FE-DATA-02, FE-DATA-04).
 */
export enum __Name__Endpoint {
  List = '/__name__',
  Item = '/__name__/{id}',
}
