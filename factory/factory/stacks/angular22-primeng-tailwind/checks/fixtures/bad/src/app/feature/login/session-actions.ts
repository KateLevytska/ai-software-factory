import { inject } from '@angular/core';
import { Router } from '@angular/router';

export function afterSignOut(): void {
  void inject(Router).navigate(['/']);
}

export function roleArea(role: string): string {
  switch (role) {
    case 'ADMIN':
      return 'admin';
    default:
      return 'home';
  }
}

export function toStart(): void {
  void inject(Router).navigateByUrl('/start');
}
