
import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';

function sesionActiva(): boolean {
  const token = sessionStorage.getItem('token');

  if (!token) return false;

  try {
    const payload = JSON.parse(
      atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))
    );

    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export const authGuard: CanActivateFn = () => {
  const router = inject(Router);

  if (sesionActiva()) return true;

  sessionStorage.removeItem('token');
  return router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);

  if (sesionActiva()) {
    return router.createUrlTree(['/inicio']);
  }

  sessionStorage.removeItem('token');
  return true;
};
