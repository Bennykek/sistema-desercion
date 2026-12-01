
import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/login/login').then(m => m.Login)
  },
  {
    path: 'inicio',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/inicio/inicio').then(m => m.Inicio)
  },
  {
    path: 'estudiantes',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/estudiantes/estudiantes').then(m => m.Estudiantes)
  },
  {
    path: 'seguimiento',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/seguimiento/seguimiento').then(m => m.Seguimiento)
  },
  {
    path: 'cursos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/cursos/cursos').then(m => m.Cursos)
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];
