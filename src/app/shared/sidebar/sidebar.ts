
import { Component } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-sidebar',
  imports: [],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss'
})
export class Sidebar {
  colapsado = false;
  mostrarConfirmacion = false;

  constructor(private router: Router) {}

  alternarSidebar(): void {
    this.colapsado = !this.colapsado;
  }

  irInicio(): void {
    this.router.navigate(['/inicio']);
  }

  irEstudiantes(): void {
    this.router.navigate(['/estudiantes']);
  }

  irSeguimiento(): void {
    this.router.navigate(['/seguimiento']);
  }

  irCursos(): void {
    this.router.navigate(['/cursos']);
  }

  abrirConfirmacion(): void {
    this.mostrarConfirmacion = true;
  }

  cancelarCierre(): void {
    this.mostrarConfirmacion = false;
  }

  confirmarCierre(): void {
    sessionStorage.removeItem('token');
    this.mostrarConfirmacion = false;
    this.router.navigate(['/login']);
  }
}
