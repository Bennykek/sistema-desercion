
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Sidebar } from '../../shared/sidebar/sidebar';
import { EstudiantesService, Estudiante } from '../../services/estudiantes';

@Component({
  selector: 'app-estudiantes',
  imports: [FormsModule, Sidebar],
  templateUrl: './estudiantes.html',
  styleUrl: './estudiantes.scss'
})
export class Estudiantes implements OnInit {
  estudiantes: Estudiante[] = [];

  readonly gradosDisponibles = ['1', '2', '3', '4', '5', '6'];

  selectedGrade = '';
  selectedSection = '';
  seccionNueva = '';
  busqueda = '';

  mostrarFormulario = false;
  mostrarEditar = false;

  nuevoNumeroOrden = 1;
  nuevosNombres = '';
  nuevosApellidos = '';
  nuevoGrado = '';
  nuevaSeccion = '';

  estudianteEditando = 0;
  numeroOrdenEditado = 1;
  nombresEditados = '';
  apellidosEditados = '';
  gradoEditado = '';
  seccionEditada = '';

  estudianteAEliminar: Estudiante | null = null;
  estudianteSeleccionada: Estudiante | null = null;

  cargando = false;
  error = '';

  constructor(
    private estudiantesService: EstudiantesService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarEstudiantes();
  }

  cargarEstudiantes(): void {
    this.cargando = true;
    this.error = '';

    this.estudiantesService.obtenerEstudiantes().subscribe({
      next: estudiantes => {
        this.estudiantes = estudiantes;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Error al cargar estudiantes:', error);
        this.error = 'No se pudieron cargar los estudiantes.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  private normalizarSeccion(seccion: string): string {
    return String(seccion).trim().toUpperCase();
  }

  get seccionesDisponibles(): string[] {
    return [...new Set(
      this.estudiantes
        .filter(e => String(e.grado) === this.selectedGrade)
        .map(e => this.normalizarSeccion(e.seccion))
        .filter(Boolean)
    )].sort();
  }

  get estudiantesDelAula(): Estudiante[] {
    return this.estudiantes.filter(e =>
      String(e.grado) === this.selectedGrade &&
      this.normalizarSeccion(e.seccion) === this.selectedSection
    );
  }

  get estudiantesFiltradas(): Estudiante[] {
    const texto = this.busqueda.trim().toLowerCase();

    if (!texto) return this.estudiantesDelAula;

    return this.estudiantesDelAula.filter(e => {
      const nombreCompleto = `${e.nombres} ${e.apellidos}`.toLowerCase();
      const numeroOrden = String(e.numeroOrden);

      return nombreCompleto.includes(texto) || numeroOrden.includes(texto);
    });
  }

  contarEstudiantesGrado(grado: string): number {
    return this.estudiantes.filter(e => String(e.grado) === grado).length;
  }

  contarEstudiantesSeccion(seccion: string): number {
    return this.estudiantes.filter(e =>
      String(e.grado) === this.selectedGrade &&
      this.normalizarSeccion(e.seccion) === this.normalizarSeccion(seccion)
    ).length;
  }

  textoEstudiantes(cantidad: number): string {
    return cantidad === 1 ? '1 estudiante' : `${cantidad} estudiantes`;
  }

  inicialesEstudiante(estudiante: Estudiante): string {
    const nombres = estudiante.nombres.trim().split(/\s+/);
    const apellidos = estudiante.apellidos.trim().split(/\s+/);

    return `${nombres[0]?.charAt(0) ?? ''}${apellidos[0]?.charAt(0) ?? ''}`.toUpperCase();
  }

  verDetalle(estudiante: Estudiante): void {
    this.estudianteSeleccionada = estudiante;
  }

  cerrarDetalle(): void {
    this.estudianteSeleccionada = null;
  }

  private numeroOrdenDisponible(
    grado: string,
    seccion: string,
    numero: number,
    excluirId = 0
  ): boolean {
    return !this.estudiantes.some(e =>
      String(e.grado) === grado &&
      this.normalizarSeccion(e.seccion) === this.normalizarSeccion(seccion) &&
      Number(e.numeroOrden) === numero &&
      Number(e.id) !== excluirId
    );
  }

  private siguienteNumeroOrden(grado: string, seccion: string): number {
    const numeros = this.estudiantes
      .filter(e =>
        String(e.grado) === grado &&
        this.normalizarSeccion(e.seccion) === this.normalizarSeccion(seccion)
      )
      .map(e => Number(e.numeroOrden))
      .filter(n => Number.isInteger(n) && n > 0);

    let siguiente = 1;

    while (numeros.includes(siguiente)) {
      siguiente++;
    }

    return siguiente;
  }

  seleccionarGrado(grado: string): void {
    this.selectedGrade = grado;
    this.selectedSection = '';
    this.busqueda = '';
    this.error = '';
  }

  seleccionarSeccion(seccion: string): void {
    this.selectedSection = this.normalizarSeccion(seccion);
    this.busqueda = '';
    this.error = '';
  }

  volverGrados(): void {
    this.selectedGrade = '';
    this.selectedSection = '';
    this.seccionNueva = '';
    this.limpiarFormularios();
    this.error = '';
  }

  volverSecciones(): void {
    this.selectedSection = '';
    this.busqueda = '';
    this.limpiarFormularios();
    this.error = '';
  }

  crearSeccion(): void {
    const seccion = this.normalizarSeccion(this.seccionNueva);

    if (!seccion || !this.selectedGrade) return;

    if (this.seccionesDisponibles.includes(seccion)) {
      this.error = 'Esta sección ya existe en el grado seleccionado.';
      return;
    }

    this.selectedSection = seccion;
    this.seccionNueva = '';
    this.busqueda = '';
    this.error = '';
    this.mostrarAgregarEstudiante();
  }

  mostrarAgregarEstudiante(): void {
    this.mostrarFormulario = true;
    this.mostrarEditar = false;

    this.nuevoGrado = this.selectedGrade;
    this.nuevaSeccion = this.selectedSection;
    this.nuevoNumeroOrden = this.siguienteNumeroOrden(
      this.nuevoGrado,
      this.nuevaSeccion
    );

    this.nuevosNombres = '';
    this.nuevosApellidos = '';
    this.error = '';
  }

  cancelarAgregarEstudiante(): void {
    this.mostrarFormulario = false;
    this.limpiarFormularioNuevo();
    this.error = '';
  }

  agregarEstudiante(): void {
    const numeroOrden = Number(this.nuevoNumeroOrden);
    const nombres = this.nuevosNombres.trim();
    const apellidos = this.nuevosApellidos.trim();
    const grado = this.nuevoGrado.trim();
    const seccion = this.normalizarSeccion(this.nuevaSeccion);

    if (
      !Number.isInteger(numeroOrden) ||
      numeroOrden <= 0 ||
      !nombres ||
      !apellidos ||
      !grado ||
      !seccion
    ) {
      this.error = 'Complete correctamente todos los campos.';
      return;
    }

    if (!this.numeroOrdenDisponible(grado, seccion, numeroOrden)) {
      this.error = `El número de orden ${numeroOrden} ya está registrado en ${grado}.º grado, sección ${seccion}.`;
      return;
    }

    this.cargando = true;
    this.error = '';

    this.estudiantesService.agregarEstudiante(
      numeroOrden,
      nombres,
      apellidos,
      grado,
      seccion
    ).subscribe({
      next: () => {
        this.mostrarFormulario = false;
        this.limpiarFormularioNuevo();
        this.selectedGrade = grado;
        this.selectedSection = seccion;
        this.cargarEstudiantes();
      },
      error: error => {
        console.error('Error al agregar estudiante:', error);
        this.error = 'No se pudo registrar la estudiante. Compruebe los datos e inténtelo nuevamente.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  mostrarEditarEstudiante(id: number): void {
    const estudiante = this.estudiantes.find(e => e.id === id);
    if (!estudiante) return;

    this.estudianteEditando = id;
    this.numeroOrdenEditado = estudiante.numeroOrden;
    this.nombresEditados = estudiante.nombres;
    this.apellidosEditados = estudiante.apellidos;
    this.gradoEditado = String(estudiante.grado);
    this.seccionEditada = estudiante.seccion;

    this.mostrarEditar = true;
    this.mostrarFormulario = false;
    this.estudianteSeleccionada = null;
    this.error = '';
  }

  cancelarEditar(): void {
    this.mostrarEditar = false;
    this.estudianteEditando = 0;
    this.limpiarFormularioEdicion();
    this.error = '';
  }

  guardarEdicion(): void {
    const numeroOrden = Number(this.numeroOrdenEditado);
    const nombres = this.nombresEditados.trim();
    const apellidos = this.apellidosEditados.trim();
    const grado = this.gradoEditado.trim();
    const seccion = this.normalizarSeccion(this.seccionEditada);

    if (
      !Number.isInteger(numeroOrden) ||
      numeroOrden <= 0 ||
      !nombres ||
      !apellidos ||
      !grado ||
      !seccion
    ) {
      this.error = 'Complete correctamente todos los campos.';
      return;
    }

    if (!this.numeroOrdenDisponible(
      grado,
      seccion,
      numeroOrden,
      this.estudianteEditando
    )) {
      this.error = `El número de orden ${numeroOrden} ya está registrado en ${grado}.º grado, sección ${seccion}.`;
      return;
    }

    this.cargando = true;
    this.error = '';

    this.estudiantesService.editarEstudiante(
      this.estudianteEditando,
      numeroOrden,
      nombres,
      apellidos,
      grado,
      seccion
    ).subscribe({
      next: () => {
        this.mostrarEditar = false;
        this.estudianteEditando = 0;
        this.limpiarFormularioEdicion();
        this.selectedGrade = grado;
        this.selectedSection = seccion;
        this.cargarEstudiantes();
      },
      error: error => {
        console.error('Error al editar estudiante:', error);
        this.error = 'No se pudieron guardar los cambios. Compruebe los datos e inténtelo nuevamente.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  solicitarEliminar(estudiante: Estudiante): void {
    this.estudianteAEliminar = estudiante;
  }

  cancelarEliminar(): void {
    this.estudianteAEliminar = null;
  }

  confirmarEliminar(): void {
    if (!this.estudianteAEliminar) return;

    const id = this.estudianteAEliminar.id;

    this.cargando = true;
    this.error = '';

    this.estudiantesService.eliminarEstudiante(id).subscribe({
      next: () => {
        this.estudianteAEliminar = null;
        this.cargarEstudiantes();
      },
      error: error => {
        console.error('Error al eliminar estudiante:', error);
        this.error = 'No se pudo eliminar la estudiante.';
        this.estudianteAEliminar = null;
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  private limpiarFormularioNuevo(): void {
    this.nuevoNumeroOrden = 1;
    this.nuevosNombres = '';
    this.nuevosApellidos = '';
    this.nuevoGrado = '';
    this.nuevaSeccion = '';
  }

  private limpiarFormularioEdicion(): void {
    this.numeroOrdenEditado = 1;
    this.nombresEditados = '';
    this.apellidosEditados = '';
    this.gradoEditado = '';
    this.seccionEditada = '';
  }

  private limpiarFormularios(): void {
    this.mostrarFormulario = false;
    this.mostrarEditar = false;
    this.limpiarFormularioNuevo();
    this.limpiarFormularioEdicion();
  }
}
