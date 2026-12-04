/**
 * API paths of the reports and of the hotels the hotel field offers, written as the ApiContract
 * writes them; the service builds a URL only from these, and the app's interceptor adds the base URL
 * (FE-DATA-02, FE-DATA-04).
 */
export enum ReportsEndpoint {
  Staff = '/admin/reports/staff',
  Hotels = '/admin/reports/hotels',
  HotelOptions = '/admin/hotels',
}
