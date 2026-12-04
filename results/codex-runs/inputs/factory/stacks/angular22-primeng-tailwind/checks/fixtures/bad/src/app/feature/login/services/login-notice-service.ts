// FE-DATA-06, FE-PRIME-06: a feature service that navigates and shows PrimeNG messages itself
import { inject, Service } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';

@Service()
export class LoginNoticeService {
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
}
