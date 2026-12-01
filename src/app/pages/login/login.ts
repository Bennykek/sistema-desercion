
import { Component, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {
  password = '';
  mostrarPassword = false;
  cargando = false;
  error = '';

  private apiUrl = 'http://127.0.0.1:8000';

  constructor(
    private http: HttpClient,
    private router: Router,
    private cd: ChangeDetectorRef
  ) {}

  iniciarSesion(): void {
    this.error = '';

    if (!this.password.trim()) {
      this.error = 'Ingrese su contraseña para continuar.';
      this.cd.detectChanges();
      return;
    }

    this.cargando = true;
    this.cd.detectChanges();

    this.http.post<{ access_token: string }>(
      `${this.apiUrl}/auth/login`,
      { password: this.password }
    ).subscribe({
      next: respuesta => {
        sessionStorage.setItem('token', respuesta.access_token);
        this.cargando = false;
        this.router.navigate(['/inicio']);
      },
      error: respuesta => {
        this.cargando = false;
        this.error = respuesta.status === 401
          ? 'La contraseña ingresada es incorrecta.'
          : 'No se pudo conectar con el servidor. Intente nuevamente.';

        this.cd.detectChanges();
      }
    });
  }
}
