
import { DecimalPipe } from '@angular/common';
import { ChangeDetectorRef, Component, NgZone, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { Asistencia, AsistenciasService } from '../../services/asistencias';
import { Curso, CursosService } from '../../services/cursos';
import { Estudiante, EstudiantesService, ResultadoPrediccion, ResultadoAnalisisSalon } from '../../services/estudiantes';
import { Nota, NotasService } from '../../services/notas';
import { Observacion, ObservacionesService } from '../../services/observaciones';
import { ReportesPdfService } from '../../services/reportes-pdf';
import { Sidebar } from '../../shared/sidebar/sidebar';

@Component({
  selector: 'app-seguimiento',
  imports: [FormsModule, Sidebar, DecimalPipe],
  templateUrl: './seguimiento.html',
  styleUrl: './seguimiento.scss'
})
export class Seguimiento implements OnInit {
  readonly gradosDisponibles = ['1', '2', '3', '4', '5', '6'];

  grado = '';
  seccion = '';
  estudianteId: number | null = null;
  estudiantes: Estudiante[] = [];
  estudiantesFiltradas: Estudiante[] = [];
  estudianteSeleccionada: Estudiante | null = null;

  cargando = false;
  error = '';

  resultadoRiesgo: ResultadoPrediccion | null = null;
  analizandoRiesgo = false;
  errorRiesgo = '';
  modalRiesgoAbierto = false;

  resultadoSalon: ResultadoAnalisisSalon | null = null;
  analizandoSalon = false;
  errorSalon = '';

  asistenciaAbierta = true;
  calificacionesAbiertas = true;
  observacionesAbiertas = true;

  asistencias: Asistencia[] = [];
  cargandoAsistencias = false;
  guardandoAsistencia = false;
  errorAsistencia = '';
  mensajeAsistencia = '';
  fechaAsistencia = this.fechaActual();
  estadoAsistencia: 'Asistió' | 'Inasistió' = 'Asistió';
  observacionAsistencia = '';
  semestreAsistencia = 1;

  cursos: Curso[] = [];
  notas: Nota[] = [];
  semestreNotas = 1;
  calificacionesEdicion: { [cursoId: number]: number | null } = {};
  cargandoNotas = false;
  guardandoNotaCurso: number | null = null;
  errorNotas = '';
  mensajeNotas = '';

  observaciones: Observacion[] = [];
  textoObservacion = '';
  cargandoObservaciones = false;
  guardandoObservacion = false;
  errorObservaciones = '';
  mensajeObservaciones = '';

  generandoReporteIntegral = false;
  confirmacionAbierta = false;
  eliminandoRegistro = false;
  tipoEliminacion: 'asistencia' | 'nota' | 'observacion' | null = null;
  asistenciaPendiente: Asistencia | null = null;
  cursoPendiente: Curso | null = null;
  observacionPendiente: Observacion | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private estudiantesService: EstudiantesService,
    private asistenciasService: AsistenciasService,
    private notasService: NotasService,
    private cursosService: CursosService,
    private observacionesService: ObservacionesService,
    private reportesPdf: ReportesPdfService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}

  private actualizarVista(): void {
    this.ngZone.run(() => this.cdr.detectChanges());
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.grado = params['grado'] || '';
      this.seccion = params['seccion'] || '';

      const id = Number(params['estudiante']);
      this.estudianteId = params['estudiante'] && Number.isFinite(id) ? id : null;

      this.estudianteSeleccionada = null;
      this.estudiantesFiltradas = [];
      this.limpiarDatosEstudiante();
      this.limpiarMensajes();

      this.resultadoSalon = null;
      this.errorSalon = '';
      this.analizandoSalon = false;

      this.semestreNotas = 1;
      this.semestreAsistencia = 1;
      this.fechaAsistencia = this.fechaActual();
      this.resultadoRiesgo = null;
      this.modalRiesgoAbierto = false;
      this.analizandoRiesgo = false;

      this.asistenciaAbierta = true;
      this.calificacionesAbiertas = true;
      this.observacionesAbiertas = true;
      this.textoObservacion = '';

      this.cancelarEliminacion();
      this.cargarEstudiantes();
    });
  }

  private fechaActual(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  }

  private normalizarGrado(grado: string): string {
    return grado.trim().match(/\d+/)?.[0] ?? grado.trim().toLowerCase();
  }

  private limpiarMensajes(): void {
    this.error = '';
    this.errorAsistencia = '';
    this.mensajeAsistencia = '';
    this.errorNotas = '';
    this.mensajeNotas = '';
    this.errorObservaciones = '';
    this.mensajeObservaciones = '';
    this.errorRiesgo = '';
  }

  private limpiarDatosEstudiante(): void {
    this.asistencias = [];
    this.cursos = [];
    this.notas = [];
    this.observaciones = [];
    this.calificacionesEdicion = {};
  }

  // GRADOS Y SECCIONES

  get seccionesDisponibles(): string[] {
    const grado = this.normalizarGrado(this.grado);
    return [...new Set(this.estudiantes
      .filter(e => this.normalizarGrado(e.grado) === grado)
      .map(e => e.seccion.trim().toUpperCase())
      .filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }

  contarEstudiantesGrado(grado: string): number {
    return this.estudiantes.filter(e =>
      this.normalizarGrado(e.grado) === this.normalizarGrado(grado)
    ).length;
  }

  contarEstudiantesSeccion(seccion: string): number {
    return this.estudiantes.filter(e =>
      this.normalizarGrado(e.grado) === this.normalizarGrado(this.grado) &&
      e.seccion.trim().toUpperCase() === seccion.trim().toUpperCase()
    ).length;
  }

  formatoEstudiantes(total: number): string {
    return `${total} ${total === 1 ? 'estudiante' : 'estudiantes'}`;
  }

  seleccionarGrado(grado: string): void {
    this.grado = this.normalizarGrado(grado);
    this.seccion = '';
    this.estudiantesFiltradas = [];
    this.limpiarResultadoSalon();
  }

  seleccionarSeccion(seccion: string): void {
    this.seccion = seccion;
    this.limpiarResultadoSalon();
    this.filtrarEstudiantes();
  }

  volverGrados(): void {
    this.grado = '';
    this.seccion = '';
    this.estudiantesFiltradas = [];
    this.limpiarResultadoSalon();
  }

  volverSecciones(): void {
    this.seccion = '';
    this.estudiantesFiltradas = [];
    this.limpiarResultadoSalon();
  }

  private limpiarResultadoSalon(): void {
    this.resultadoSalon = null;
    this.errorSalon = '';
    this.analizandoSalon = false;
  }

  cerrarResultadosSalon(): void {
    this.resultadoSalon = null;
    this.actualizarVista();
  }

  // ESTUDIANTES

  cargarEstudiantes(): void {
    this.cargando = true;
    this.error = '';
    this.actualizarVista();

    this.estudiantesService.obtenerEstudiantes().subscribe({
      next: estudiantes => {
        this.estudiantes = estudiantes;

        if (this.estudianteId !== null) {
          this.estudianteSeleccionada = estudiantes.find(e => e.id === this.estudianteId) ?? null;

          if (this.estudianteSeleccionada) {
            this.cargarAsistencias();
            this.cargarCursos();
            this.cargarNotas();
            this.cargarObservaciones();
          } else {
            this.error = 'No se encontró la estudiante.';
            this.limpiarDatosEstudiante();
          }
        } else {
          this.estudianteSeleccionada = null;
          this.limpiarDatosEstudiante();
          this.filtrarEstudiantes();
        }

        this.cargando = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al obtener estudiantes:', error);
        this.error = 'No se pudieron cargar las estudiantes.';
        this.limpiarDatosEstudiante();
        this.cargando = false;
        this.actualizarVista();
      }
    });
  }

  filtrarEstudiantes(): void {
    if (!this.grado || !this.seccion) {
      this.estudiantesFiltradas = [];
      return;
    }

    this.estudiantesFiltradas = this.estudiantes
      .filter(e =>
        this.normalizarGrado(e.grado) === this.normalizarGrado(this.grado) &&
        e.seccion.trim().toUpperCase() === this.seccion.trim().toUpperCase()
      )
      .sort((a, b) => a.numeroOrden - b.numeroOrden);
  }

  verSeguimiento(estudiante: Estudiante): void {
    this.router.navigate(['/seguimiento'], {
      queryParams: {
        estudiante: estudiante.id,
        grado: estudiante.grado,
        seccion: estudiante.seccion
      }
    });
  }

  verSeguimientoResultado(estudianteId: number): void {
    const estudiante = this.estudiantes.find(e => e.id === estudianteId);
    if (!estudiante) return;
    this.verSeguimiento(estudiante);
  }

  volver(): void {
    this.cancelarEliminacion();
    this.router.navigate(['/seguimiento'], {
      queryParams: { grado: this.grado, seccion: this.seccion }
    });
  }

  // APARTADOS DESPLEGABLES

  alternarAsistencia(): void {
    this.asistenciaAbierta = !this.asistenciaAbierta;
  }

  alternarCalificaciones(): void {
    this.calificacionesAbiertas = !this.calificacionesAbiertas;
  }

  alternarObservaciones(): void {
    this.observacionesAbiertas = !this.observacionesAbiertas;
  }

  // MACHINE LEARNING: ANÁLISIS INDIVIDUAL

  analizarRiesgo(): void {
    if (!this.estudianteSeleccionada || this.analizandoRiesgo) return;

    this.analizandoRiesgo = true;
    this.errorRiesgo = '';
    this.resultadoRiesgo = null;
    this.actualizarVista();

    this.estudiantesService.analizarRiesgo(this.estudianteSeleccionada.id).subscribe({
      next: resultado => {
        this.resultadoRiesgo = resultado;
        this.modalRiesgoAbierto = true;
        this.estudianteSeleccionada!.riesgo = resultado.riesgo;

        this.estudiantes = this.estudiantes.map(e =>
          e.id === resultado.estudiante_id ? { ...e, riesgo: resultado.riesgo } : e
        );

        this.analizandoRiesgo = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al analizar riesgo:', error);
        this.errorRiesgo = error.error?.detail ||
          'No se pudo realizar el análisis. Verifica que existan notas y asistencias.';
        this.analizandoRiesgo = false;
        this.actualizarVista();
      }
    });
  }

  obtenerConfianzaRiesgo(): number {
    if (!this.resultadoRiesgo) return 0;
    const nivel = this.resultadoRiesgo.riesgo;
    if (!['Bajo', 'Medio', 'Alto'].includes(nivel)) return 0;

    const confianza = this.resultadoRiesgo.confianza[
      nivel as keyof typeof this.resultadoRiesgo.confianza
    ];
    return confianza <= 1 ? confianza * 100 : confianza;
  }

  cerrarModalRiesgo(): void {
    this.modalRiesgoAbierto = false;
    this.actualizarVista();
  }

  // MACHINE LEARNING: ANÁLISIS GRUPAL

  analizarRiesgoSalon(): void {
    if (!this.grado || !this.seccion || this.analizandoSalon) return;

    if (!this.estudiantesFiltradas.length) {
      this.errorSalon = 'No hay estudiantes en esta sección para analizar.';
      return;
    }

    this.analizandoSalon = true;
    this.errorSalon = '';
    this.resultadoSalon = null;
    this.actualizarVista();

    this.estudiantesService.analizarRiesgoSalon(this.grado, this.seccion).subscribe({
      next: resultado => {
        this.resultadoSalon = resultado;

        const riesgos = new Map(
          resultado.resultados.map(r => [r.estudiante_id, r.riesgo])
        );

        this.estudiantes = this.estudiantes.map(e => ({
          ...e,
          riesgo: riesgos.get(e.id) ?? e.riesgo
        }));

        this.filtrarEstudiantes();
        this.analizandoSalon = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al analizar el salón:', error);
        this.errorSalon = error.error?.detail || 'No se pudo realizar el análisis del salón.';
        this.analizandoSalon = false;
        this.actualizarVista();
      }
    });
  }

  // ASISTENCIAS

  get porcentajeAsistencia(): number {
    if (!this.asistencias.length) return 0;
    const presentes = this.asistencias.filter(a => a.estado === 'Asistió').length;
    return Math.round(presentes / this.asistencias.length * 100);
  }

  get claseAsistencia(): string {
    if (this.porcentajeAsistencia === 0) return 'attendance-red';
    if (this.porcentajeAsistencia <= 50) return 'attendance-yellow';
    return 'attendance-green';
  }

  cargarAsistencias(): void {
    if (this.estudianteId === null) {
      this.asistencias = [];
      return;
    }

    this.cargandoAsistencias = true;
    this.errorAsistencia = '';
    this.actualizarVista();

    this.asistenciasService.obtenerAsistencias(this.estudianteId).subscribe({
      next: asistencias => {
        this.asistencias = [...asistencias].sort((a, b) => b.fecha.localeCompare(a.fecha));
        this.cargandoAsistencias = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al cargar asistencias:', error);
        this.errorAsistencia = 'No se pudo cargar el historial de asistencia.';
        this.cargandoAsistencias = false;
        this.actualizarVista();
      }
    });
  }

  guardarAsistencia(): void {
    if (this.estudianteId === null) {
      this.errorAsistencia = 'Selecciona una estudiante antes de registrar asistencia.';
      return;
    }
    if (!this.fechaAsistencia) {
      this.errorAsistencia = 'Selecciona una fecha para la asistencia.';
      return;
    }

    this.guardandoAsistencia = true;
    this.errorAsistencia = '';
    this.mensajeAsistencia = '';
    this.actualizarVista();

    this.asistenciasService.registrarAsistencia(
      this.estudianteId,
      this.fechaAsistencia,
      this.estadoAsistencia,
      this.observacionAsistencia.trim() || null,
      this.semestreAsistencia
    ).subscribe({
      next: asistencia => {
        this.asistencias = [
          asistencia,
          ...this.asistencias.filter(a =>
            a.fecha !== asistencia.fecha || a.semestre !== asistencia.semestre
          )
        ].sort((a, b) => b.fecha.localeCompare(a.fecha));

        this.observacionAsistencia = '';
        this.mensajeAsistencia = 'La asistencia se guardó correctamente.';
        this.guardandoAsistencia = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al guardar asistencia:', error);
        this.errorAsistencia = error.error?.detail ||
          'No se pudo guardar la asistencia. Verifica la conexión con el servidor.';
        this.guardandoAsistencia = false;
        this.actualizarVista();
      }
    });
  }

  eliminarAsistencia(asistencia: Asistencia): void {
    this.tipoEliminacion = 'asistencia';
    this.asistenciaPendiente = asistencia;
    this.cursoPendiente = null;
    this.observacionPendiente = null;
    this.confirmacionAbierta = true;
  }

  private confirmarEliminarAsistencia(asistencia: Asistencia): void {
    if (this.estudianteId === null) return;

    this.eliminandoRegistro = true;
    this.errorAsistencia = '';
    this.mensajeAsistencia = '';
    this.actualizarVista();

    this.asistenciasService.eliminarAsistencia(
      this.estudianteId, asistencia.fecha, asistencia.semestre
    ).subscribe({
      next: () => {
        this.asistencias = this.asistencias.filter(a =>
          a.fecha !== asistencia.fecha || a.semestre !== asistencia.semestre
        );
        this.mensajeAsistencia = 'El registro de asistencia se eliminó correctamente.';
        this.finalizarEliminacion();
      },
      error: error => {
        console.error('Error al eliminar asistencia:', error);
        this.errorAsistencia = 'No se pudo eliminar el registro de asistencia.';
        this.finalizarEliminacion();
      }
    });
  }

  // CURSOS Y CALIFICACIONES

  cargarCursos(): void {
    if (!this.estudianteSeleccionada) {
      this.cursos = [];
      return;
    }

    const grado = this.normalizarGrado(this.estudianteSeleccionada.grado);
    this.cursosService.obtenerCursos().subscribe({
      next: cursos => {
        this.cursos = cursos
          .filter(c => this.normalizarGrado(c.grado) === grado)
          .sort((a, b) => a.nombre.localeCompare(b.nombre));
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al cargar cursos:', error);
        this.errorNotas = 'No se pudieron cargar los cursos.';
        this.actualizarVista();
      }
    });
  }

  cambiarSemestreNotas(): void {
    this.mensajeNotas = '';
    this.errorNotas = '';
    this.cargarNotas();
  }

  cargarNotas(): void {
    if (this.estudianteId === null) {
      this.notas = [];
      this.calificacionesEdicion = {};
      return;
    }

    this.cargandoNotas = true;
    this.errorNotas = '';
    this.actualizarVista();

    this.notasService.obtenerNotasEstudiante(this.estudianteId, this.semestreNotas).subscribe({
      next: notas => {
        this.notas = notas;
        this.calificacionesEdicion = {};
        for (const nota of notas) this.calificacionesEdicion[nota.cursoId] = nota.calificacion;
        this.cargandoNotas = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al cargar calificaciones:', error);
        this.errorNotas = 'No se pudieron cargar las calificaciones.';
        this.cargandoNotas = false;
        this.actualizarVista();
      }
    });
  }

  obtenerNotaCurso(cursoId: number): number | null {
    return this.notas.find(n =>
      n.cursoId === cursoId && n.semestre === this.semestreNotas
    )?.calificacion ?? null;
  }

  guardarNota(curso: Curso): void {
    if (this.estudianteId === null) {
      this.errorNotas = 'No se ha seleccionado una estudiante.';
      return;
    }

    const valor = this.calificacionesEdicion[curso.id];
    const calificacion = Number(valor);

    if (valor === null || valor === undefined ||
      !Number.isFinite(calificacion) || calificacion < 0 || calificacion > 20) {
      this.errorNotas = 'Ingresa una calificación válida entre 0 y 20.';
      return;
    }

    this.guardandoNotaCurso = curso.id;
    this.errorNotas = '';
    this.mensajeNotas = '';
    this.actualizarVista();

    this.notasService.guardarNota(
      this.estudianteId, curso.id, this.semestreNotas, calificacion
    ).subscribe({
      next: nota => {
        this.notas = [
          ...this.notas.filter(n => n.cursoId !== curso.id || n.semestre !== this.semestreNotas),
          nota
        ];
        this.calificacionesEdicion[curso.id] = nota.calificacion;
        this.mensajeNotas = `La nota de ${curso.nombre} se guardó correctamente.`;
        this.guardandoNotaCurso = null;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al guardar calificación:', error);
        this.errorNotas = 'No se pudo guardar la calificación. Verifica la conexión con el servidor.';
        this.guardandoNotaCurso = null;
        this.actualizarVista();
      }
    });
  }

  obtenerPromedioSemestre(): number {
    return this.notasService.calcularPromedioSemestre(this.notas);
  }

  eliminarNota(curso: Curso): void {
    if (this.estudianteId === null || this.obtenerNotaCurso(curso.id) === null) return;
    this.tipoEliminacion = 'nota';
    this.cursoPendiente = curso;
    this.asistenciaPendiente = null;
    this.observacionPendiente = null;
    this.confirmacionAbierta = true;
  }

  private confirmarEliminarNota(curso: Curso): void {
    if (this.estudianteId === null) return;

    this.eliminandoRegistro = true;
    this.errorNotas = '';
    this.mensajeNotas = '';
    this.actualizarVista();

    this.notasService.eliminarNota(this.estudianteId, curso.id, this.semestreNotas).subscribe({
      next: () => {
        this.notas = this.notas.filter(n =>
          n.cursoId !== curso.id || n.semestre !== this.semestreNotas
        );
        this.calificacionesEdicion[curso.id] = null;
        this.mensajeNotas = `La nota de ${curso.nombre} se eliminó correctamente.`;
        this.finalizarEliminacion();
      },
      error: error => {
        console.error('Error al eliminar calificación:', error);
        this.errorNotas = 'No se pudo eliminar la calificación.';
        this.finalizarEliminacion();
      }
    });
  }

  // OBSERVACIONES

  cargarObservaciones(): void {
    if (this.estudianteId === null) {
      this.observaciones = [];
      return;
    }

    this.cargandoObservaciones = true;
    this.errorObservaciones = '';
    this.actualizarVista();

    this.observacionesService.obtenerObservaciones(this.estudianteId).subscribe({
      next: observaciones => {
        this.observaciones = [...observaciones].sort((a, b) => b.fecha.localeCompare(a.fecha));
        this.cargandoObservaciones = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al cargar observaciones:', error);
        this.errorObservaciones = 'No se pudo cargar el historial de observaciones.';
        this.cargandoObservaciones = false;
        this.actualizarVista();
      }
    });
  }

  guardarObservacion(): void {
    if (this.estudianteId === null) {
      this.errorObservaciones = 'Selecciona una estudiante antes de continuar.';
      return;
    }

    const texto = this.textoObservacion.trim();
    if (!texto) {
      this.errorObservaciones = 'Escribe una observación antes de guardarla.';
      return;
    }

    this.guardandoObservacion = true;
    this.errorObservaciones = '';
    this.mensajeObservaciones = '';
    this.actualizarVista();

    this.observacionesService.registrarObservacion(this.estudianteId, texto).subscribe({
      next: observacion => {
        this.observaciones = [
          observacion,
          ...this.observaciones.filter(o => o.id !== observacion.id)
        ].sort((a, b) => b.fecha.localeCompare(a.fecha));

        this.textoObservacion = '';
        this.mensajeObservaciones = 'La observación se guardó correctamente.';
        this.guardandoObservacion = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al guardar observación:', error);
        this.errorObservaciones = 'No se pudo guardar la observación. Verifica la conexión con el servidor.';
        this.guardandoObservacion = false;
        this.actualizarVista();
      }
    });
  }

  eliminarObservacion(observacion: Observacion): void {
    this.tipoEliminacion = 'observacion';
    this.observacionPendiente = observacion;
    this.asistenciaPendiente = null;
    this.cursoPendiente = null;
    this.confirmacionAbierta = true;
  }

  private confirmarEliminarObservacion(observacion: Observacion): void {
    this.eliminandoRegistro = true;
    this.errorObservaciones = '';
    this.mensajeObservaciones = '';
    this.actualizarVista();

    this.observacionesService.eliminarObservacion(observacion.id).subscribe({
      next: () => {
        this.observaciones = this.observaciones.filter(o => o.id !== observacion.id);
        this.mensajeObservaciones = 'La observación se eliminó correctamente.';
        this.finalizarEliminacion();
      },
      error: error => {
        console.error('Error al eliminar observación:', error);
        this.errorObservaciones = 'No se pudo eliminar la observación.';
        this.finalizarEliminacion();
      }
    });
  }

  // REPORTES PDF

  descargarReporteAsistencia(): void {
    if (!this.estudianteSeleccionada || this.cargandoAsistencias) return;
    this.reportesPdf.exportarAsistencia(this.estudianteSeleccionada, this.asistencias);
  }

  descargarReporteIntegral(): void {
    if (!this.estudianteSeleccionada || this.estudianteId === null || this.generandoReporteIntegral) return;

    this.generandoReporteIntegral = true;
    this.errorNotas = '';
    this.actualizarVista();

    this.notasService.obtenerTodasLasNotas(this.estudianteId).subscribe({
      next: todasLasNotas => {
        this.reportesPdf.exportarReporteIntegral(
          this.estudianteSeleccionada!,
          this.asistencias,
          todasLasNotas,
          this.observaciones,
          this.cursos
        );
        this.generandoReporteIntegral = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al obtener todas las notas:', error);
        this.errorNotas = 'No se pudieron obtener todas las calificaciones para generar el reporte.';
        this.generandoReporteIntegral = false;
        this.actualizarVista();
      }
    });
  }

  // CONFIRMACIÓN DE ELIMINACIÓN

  cancelarEliminacion(): void {
    if (this.eliminandoRegistro) return;
    this.confirmacionAbierta = false;
    this.tipoEliminacion = null;
    this.asistenciaPendiente = null;
    this.cursoPendiente = null;
    this.observacionPendiente = null;
    this.actualizarVista();
  }

  confirmarEliminacion(): void {
    if (this.estudianteId === null || this.eliminandoRegistro) return;

    if (this.tipoEliminacion === 'asistencia' && this.asistenciaPendiente) {
      this.confirmarEliminarAsistencia(this.asistenciaPendiente);
    } else if (this.tipoEliminacion === 'nota' && this.cursoPendiente) {
      this.confirmarEliminarNota(this.cursoPendiente);
    } else if (this.tipoEliminacion === 'observacion' && this.observacionPendiente) {
      this.confirmarEliminarObservacion(this.observacionPendiente);
    }
  }

  private finalizarEliminacion(): void {
    this.eliminandoRegistro = false;
    this.confirmacionAbierta = false;
    this.tipoEliminacion = null;
    this.asistenciaPendiente = null;
    this.cursoPendiente = null;
    this.observacionPendiente = null;
    this.actualizarVista();
  }
}
