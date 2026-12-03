import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface Estudiante {
  id: number;
  numeroOrden: number;
  nombres: string;
  apellidos: string;
  grado: string;
  seccion: string;
  riesgo: string;
}

interface EstudianteAPI {
  id: number;
  numero_orden: number;
  nombres: string;
  apellidos: string;
  grado: string;
  seccion: string;
  riesgo: string;
  created_at?: string;
}

export interface ResultadoPrediccion {
  mensaje: string;
  estudiante_id: number;
  riesgo: string;
  confianza: {
    Alto: number;
    Bajo: number;
    Medio: number;
  };
  indicadores: {
    asistencia: number;
    promedio: number;
    cursos_desaprobados: number;
    observaciones: number;
  };
}

export interface ResultadoEstudianteSalon {
  estudiante_id: number;
  numero_orden: number;
  nombres: string;
  apellidos: string;
  riesgo: string;
  error: string | null;
}

export interface ResultadoAnalisisSalon {
  mensaje: string;
  grado: string;
  seccion: string;
  total: number;
  bajo: number;
  medio: number;
  alto: number;
  sin_analizar: number;
  resultados: ResultadoEstudianteSalon[];
}

@Injectable({ providedIn: 'root' })
export class EstudiantesService {
  private apiUrl = 'http://127.0.0.1:8000';

  constructor(private http: HttpClient) {}

  private adaptar(estudiante: EstudianteAPI): Estudiante {
    return {
      id: estudiante.id,
      numeroOrden: estudiante.numero_orden,
      nombres: estudiante.nombres,
      apellidos: estudiante.apellidos,
      grado: estudiante.grado,
      seccion: estudiante.seccion,
      riesgo: estudiante.riesgo
    };
  }

  obtenerEstudiantes(): Observable<Estudiante[]> {
    return this.http.get<EstudianteAPI[]>(
      `${this.apiUrl}/estudiantes`
    ).pipe(
      map(estudiantes => estudiantes.map(e => this.adaptar(e)))
    );
  }

  agregarEstudiante(
    numeroOrden: number,
    nombres: string,
    apellidos: string,
    grado: string,
    seccion: string
  ): Observable<Estudiante> {
    return this.http.post<EstudianteAPI>(
      `${this.apiUrl}/estudiantes`,
      { numero_orden: numeroOrden, nombres, apellidos, grado, seccion }
    ).pipe(map(e => this.adaptar(e)));
  }

  editarEstudiante(
    id: number,
    numeroOrden: number,
    nombres: string,
    apellidos: string,
    grado: string,
    seccion: string
  ): Observable<Estudiante> {
    return this.http.put<EstudianteAPI>(
      `${this.apiUrl}/estudiantes/${id}`,
      { numero_orden: numeroOrden, nombres, apellidos, grado, seccion }
    ).pipe(map(e => this.adaptar(e)));
  }

  eliminarEstudiante(id: number): Observable<{ mensaje: string }> {
    return this.http.delete<{ mensaje: string }>(
      `${this.apiUrl}/estudiantes/${id}`
    );
  }

  analizarRiesgo(id: number): Observable<ResultadoPrediccion> {
    return this.http.post<ResultadoPrediccion>(
      `${this.apiUrl}/machine-learning/predecir/${id}`,
      {}
    );
  }

  analizarRiesgoSalon(
    grado: string,
    seccion: string
  ): Observable<ResultadoAnalisisSalon> {
    return this.http.post<ResultadoAnalisisSalon>(
      `${this.apiUrl}/machine-learning/predecir-salon`,
      { grado, seccion }
    );
  }
}
