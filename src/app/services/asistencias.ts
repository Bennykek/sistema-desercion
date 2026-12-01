import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface Asistencia {
  id: number;
  estudianteId: number;
  fecha: string;
  estado: 'Asistió' | 'Inasistió';
  observacion: string | null;
  semestre: number;
}

interface AsistenciaAPI {
  id: number;
  estudiante_id: number;
  fecha: string;
  estado: 'Asistió' | 'Inasistió';
  observacion: string | null;
  semestre: number;
}

@Injectable({
  providedIn: 'root'
})
export class AsistenciasService {
  private readonly API = 'http://127.0.0.1:8000';

  constructor(private http: HttpClient) {}

  private transformar(datos: AsistenciaAPI[]): Asistencia[] {
    return datos.map(a => ({
      id: a.id,
      estudianteId: a.estudiante_id,
      fecha: a.fecha,
      estado: a.estado,
      observacion: a.observacion,
      semestre: a.semestre
    }));
  }

  obtenerAsistencias(estudianteId: number): Observable<Asistencia[]> {
    return this.http.get<AsistenciaAPI[]>(
      `${this.API}/asistencias/estudiante/${estudianteId}`
    ).pipe(map(datos => this.transformar(datos)));
  }

  obtenerAsistenciasSemestre(
    estudianteId: number,
    semestre: number
  ): Observable<Asistencia[]> {
    return this.http.get<AsistenciaAPI[]>(
      `${this.API}/asistencias/estudiante/${estudianteId}/semestre/${semestre}`
    ).pipe(map(datos => this.transformar(datos)));
  }

  registrarAsistencia(
    estudianteId: number,
    fecha: string,
    estado: 'Asistió' | 'Inasistió',
    observacion: string | null,
    semestre: number
  ): Observable<Asistencia> {
    return this.http.post<AsistenciaAPI>(
      `${this.API}/asistencias`,
      {
        estudiante_id: estudianteId,
        fecha,
        estado,
        observacion,
        semestre
      }
    ).pipe(
      map(a => this.transformar([a])[0])
    );
  }

  eliminarAsistencia(
    estudianteId: number,
    fecha: string,
    semestre: number
  ): Observable<any> {
    return this.http.delete(
      `${this.API}/asistencias/${estudianteId}/${fecha}/${semestre}`
    );
  }
}