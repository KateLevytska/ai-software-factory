import { Service, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

// eslint-disable-next-line
@Service()
export class ReservationsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'from-environment';
  list() {
    return this.http.get('https://api.example/api/reservations', { headers: { Authorization: 'Bearer x' } });
  }
  cancel(id: string) {
    return this.http.post(`${this.baseUrl}/reservations/${id}/cancel`, {});
  }
}
