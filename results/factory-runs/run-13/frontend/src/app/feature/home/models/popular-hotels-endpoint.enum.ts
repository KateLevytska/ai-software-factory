/**
 * API path of the popular hotels, written as the ApiContract writes it; the service builds the URL
 * from it and the app's interceptor adds the base URL (FE-DATA-02, FE-DATA-04).
 */
export enum PopularHotelsEndpoint {
  List = '/hotels/popular',
}
