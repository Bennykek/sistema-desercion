
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

import { Sidebar } from '../../shared/sidebar/sidebar';
import { EstudiantesService, Estudiante } from '../../services/estudiantes';
import { AsistenciasService, Asistencia } from '../../services/asistencias';
import { NotasService, Nota } from '../../services/notas';
import { ReportesPdfService } from '../../services/reportes-pdf';

interface DatosEstudiante {
  estudiante: Estudiante;
  asistencias: Asistencia[];
  notas: Nota[];
}

interface Rendimiento {
  nombre: string;
  promedio: number;
  asistencia: number;
}

@Component({
  selector: 'app-inicio',
  imports: [Sidebar, FormsModule, DecimalPipe],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss'
})
export class Inicio implements OnInit {
  registros: DatosEstudiante[] = [];

  cargando = true;
  errorCarga = false;

  gradoSeleccionado = 'Todos';
  seccionSeleccionada = 'Todas';

  mostrarAsistenciaEnGraficos = true;

  constructor(
    private estudiantesService: EstudiantesService,
    private asistenciasService: AsistenciasService,
    private notasService: NotasService,
    private reportesPdf: ReportesPdfService,
    private cd: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarEstadisticas();
  }

  cargarEstadisticas(): void {
    this.cargando = true;
    this.errorCarga = false;

    this.estudiantesService.obtenerEstudiantes().subscribe({
      next: estudiantes => {
        if (!estudiantes.length) {
          this.registros = [];
          this.finalizarCarga();
          return;
        }

        forkJoin(
          estudiantes.map(estudiante =>
            forkJoin({
              asistencias: this.asistenciasService
                .obtenerAsistencias(estudiante.id)
                .pipe(catchError(() => of([] as Asistencia[]))),
              notas: this.notasService
                .obtenerTodasLasNotas(estudiante.id)
                .pipe(catchError(() => of([] as Nota[])))
            }).pipe(map(datos => ({ estudiante, ...datos })))
          )
        ).subscribe({
          next: datos => {
            this.registros = datos;
            this.finalizarCarga();
          },
          error: error => {
            console.error('Error al cargar los datos:', error);
            this.errorCarga = true;
            this.finalizarCarga();
          }
        });
      },
      error: error => {
        console.error('Error al cargar estudiantes:', error);
        this.errorCarga = true;
        this.finalizarCarga();
      }
    });
  }

  private finalizarCarga(): void {
    this.cargando = false;
    this.cd.markForCheck();
  }

  // FILTROS

  get estudiantesFiltrados(): Estudiante[] {
    return this.registros
      .map(r => r.estudiante)
      .filter(e =>
        (this.gradoSeleccionado === 'Todos' ||
          e.grado === this.gradoSeleccionado) &&
        (this.seccionSeleccionada === 'Todas' ||
          e.seccion === this.seccionSeleccionada)
      );
  }

  get grados(): string[] {
    return [...new Set(this.registros.map(r => r.estudiante.grado))]
      .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }

  get secciones(): string[] {
    return [...new Set(
      this.registros
        .map(r => r.estudiante)
        .filter(e =>
          this.gradoSeleccionado === 'Todos' ||
          e.grado === this.gradoSeleccionado
        )
        .map(e => e.seccion)
    )].sort();
  }

  cambiarGrado(): void {
    this.seccionSeleccionada = 'Todas';
  }

  get filtrosCompletos(): boolean {
    return this.gradoSeleccionado !== 'Todos' &&
      this.seccionSeleccionada !== 'Todas';
  }

  normalizar(texto: string | null | undefined): string {
    return (texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  private contarRiesgo(tipo: string): number {
    return this.estudiantesFiltrados.filter(e =>
      this.normalizar(e.riesgo).includes(tipo)
    ).length;
  }

  // INDICADORES DE ESTUDIANTES

  get totalEstudiantes(): number {
    return this.estudiantesFiltrados.length;
  }

  get riesgoBajo(): number {
    return this.estudiantesFiltrados.filter(e => {
      const riesgo = this.normalizar(e.riesgo);
      return riesgo.includes('bajo') || riesgo.includes('sin riesgo');
    }).length;
  }

  get riesgoMedio(): number {
    return this.contarRiesgo('medio');
  }

  get riesgoAlto(): number {
    return this.contarRiesgo('alto');
  }

  get pendientes(): number {
    return Math.max(
      0,
      this.totalEstudiantes -
      this.riesgoBajo -
      this.riesgoMedio -
      this.riesgoAlto
    );
  }

  get totalEvaluadas(): number {
    return this.riesgoBajo + this.riesgoMedio + this.riesgoAlto;
  }

  get alertas(): Estudiante[] {
    return this.estudiantesFiltrados.filter(e => {
      const riesgo = this.normalizar(e.riesgo);
      return riesgo.includes('medio') || riesgo.includes('alto');
    });
  }

  porcentaje(valor: number): string {
    return this.totalEstudiantes
      ? (valor / this.totalEstudiantes * 100).toFixed(1)
      : '0.0';
  }

  get graficoFondo(): string {
    if (!this.totalEstudiantes) return '#e5e7eb';

    const bajo = this.riesgoBajo / this.totalEstudiantes * 100;
    const medio = bajo + this.riesgoMedio / this.totalEstudiantes * 100;
    const alto = medio + this.riesgoAlto / this.totalEstudiantes * 100;

    return `conic-gradient(
      #20a568 0% ${bajo}%,
      #e7b43c ${bajo}% ${medio}%,
      #d94b54 ${medio}% ${alto}%,
      #a5afbd ${alto}% 100%
    )`;
  }

  // ASISTENCIA GENERAL

  private get asistenciasFiltradas(): Asistencia[] {
    const ids = new Set(this.estudiantesFiltrados.map(e => e.id));

    return this.registros
      .filter(r => ids.has(r.estudiante.id))
      .flatMap(r => r.asistencias);
  }

  get totalAsistencias(): number {
    return this.asistenciasFiltradas.length;
  }

  get asistieron(): number {
    return this.asistenciasFiltradas.filter(
      a => this.normalizar(a.estado) === 'asistio'
    ).length;
  }

  get inasistieron(): number {
    return this.asistenciasFiltradas.filter(
      a => this.normalizar(a.estado) === 'inasistio'
    ).length;
  }

  get porcentajeAsistencia(): number {
    return this.totalAsistencias
      ? Math.round(this.asistieron / this.totalAsistencias * 100)
      : 0;
  }

  get porcentajeInasistencia(): number {
    return this.totalAsistencias
      ? Math.round(this.inasistieron / this.totalAsistencias * 100)
      : 0;
  }

  // CALIFICACIONES

  get notasFiltradas(): Nota[] {
    const ids = new Set(this.estudiantesFiltrados.map(e => e.id));

    return this.registros
      .filter(r => ids.has(r.estudiante.id))
      .flatMap(r => r.notas)
      .filter(n => n.calificacion !== null);
  }

  get promedioGeneral(): number {
    return this.calcularPromedio(this.notasFiltradas);
  }

  private calcularPromedio(notas: Nota[]): number {
    const registradas = notas.filter(n => n.calificacion !== null);

    if (!registradas.length) return 0;

    const suma = registradas.reduce(
      (total, nota) => total + (nota.calificacion ?? 0),
      0
    );

    return Number((suma / registradas.length).toFixed(2));
  }

  // RENDIMIENTO POR GRADO Y SECCIÓN

  get rendimientoPorGrado(): Rendimiento[] {
    return this.agruparRendimiento(
      this.estudiantesFiltrados,
      e => e.grado
    );
  }

  get rendimientoPorSeccion(): Rendimiento[] {
    return this.agruparRendimiento(
      this.estudiantesFiltrados,
      e => `${e.grado} - ${e.seccion}`
    );
  }

  private agruparRendimiento(
    estudiantes: Estudiante[],
    obtenerNombre: (e: Estudiante) => string
  ): Rendimiento[] {
    const grupos = new Map<string, DatosEstudiante[]>();

    for (const estudiante of estudiantes) {
      const nombre = obtenerNombre(estudiante);
      const registro = this.registros.find(
        r => r.estudiante.id === estudiante.id
      );

      if (!registro) continue;

      if (!grupos.has(nombre)) {
        grupos.set(nombre, []);
      }

      grupos.get(nombre)!.push(registro);
    }

    return [...grupos.entries()]
      .map(([nombre, registros]) => {
        const notas = registros.flatMap(r => r.notas);
        const asistencias = registros.flatMap(r => r.asistencias);

        const totalRegistros = asistencias.filter(a => {
          const estado = this.normalizar(a.estado);
          return estado === 'asistio' || estado === 'inasistio';
        }).length;

        const presentes = asistencias.filter(
          a => this.normalizar(a.estado) === 'asistio'
        ).length;

        return {
          nombre,
          promedio: this.calcularPromedio(notas),
          asistencia: totalRegistros
            ? Number((presentes / totalRegistros * 100).toFixed(1))
            : 0
        };
      })
      .filter(g => g.promedio > 0 || g.asistencia > 0)
      .sort((a, b) => a.promedio - b.promedio);
  }

  // COORDENADAS DE LOS GRÁFICOS

  puntosAsistencia(grupos: Rendimiento[]): string {
    if (!grupos.length) return '';

    return grupos
      .map((grupo, indice) => {
        const x = this.puntoX(indice, grupos.length);
        const y = 100 - grupo.asistencia;
        return `${x},${y}`;
      })
      .join(' ');
  }

  puntoX(indice: number, total: number): number {
    return ((indice + 0.5) / total) * 100;
  }

  puntoY(asistencia: number): number {
    return 100 - asistencia;
  }

  alternarAsistencia(): void {
    this.mostrarAsistenciaEnGraficos = !this.mostrarAsistenciaEnGraficos;
  }

  // REPORTES PDF

  descargarReporteEstudiantes(): void {
    if (
      !this.filtrosCompletos ||
      this.cargando ||
      !this.estudiantesFiltrados.length
    ) {
      return;
    }

    this.reportesPdf.exportarEstudiantes(this.estudiantesFiltrados);
  }

  descargarReporteAlertas(): void {
    if (
      !this.filtrosCompletos ||
      this.cargando ||
      !this.alertas.length
    ) {
      return;
    }

    this.reportesPdf.exportarAlertas(this.estudiantesFiltrados);
  }
}
