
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

  get seccionesDisponibles(): string[] {
    return [...new Set(
      this.estudiantes
        .filter(e => String(e.grado) === this.selectedGrade)
        .map(e => String(e.seccion).trim().toUpperCase())
        .filter(Boolean)
    )].sort();
  }

  get estudiantesDelAula(): Estudiante[] {
    return this.estudiantes.filter(e =>
      String(e.grado) === this.selectedGrade &&
      String(e.seccion).trim().toUpperCase() === this.selectedSection
    );
  }

  get estudiantesFiltradas(): Estudiante[] {
    const texto = this.busqueda.trim().toLowerCase();

    return this.estudiantesDelAula.filter(e =>
      `${e.nombres} ${e.apellidos}`.toLowerCase().includes(texto)
    );
  }

  contarEstudiantesGrado(grado: string): number {
    return this.estudiantes.filter(e => String(e.grado) === grado).length;
  }

  contarEstudiantesSeccion(seccion: string): number {
    return this.estudiantes.filter(e =>
      String(e.grado) === this.selectedGrade &&
      String(e.seccion).trim().toUpperCase() === seccion
    ).length;
  }

  textoEstudiantes(cantidad: number): string {
    return cantidad === 1 ? '1 estudiante' : `${cantidad} estudiantes`;
  }

  private numeroOrdenDisponible(
    grado: string,
    numero: number,
    excluirId = 0
  ): boolean {
    return !this.estudiantes.some(e =>
      String(e.grado) === grado &&
      Number(e.numeroOrden) === Number(numero) &&
      e.id !== excluirId
    );
  }

  private siguienteNumeroOrden(grado: string): number {
    const numeros = this.estudiantes
      .filter(e => String(e.grado) === grado)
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
    this.selectedSection = seccion;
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
    const seccion = this.seccionNueva.trim().toUpperCase();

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
    this.nuevoNumeroOrden = this.siguienteNumeroOrden(this.selectedGrade);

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
    const nombres = this.nuevosNombres.trim();
    const apellidos = this.nuevosApellidos.trim();
    const grado = this.nuevoGrado.trim();
    const seccion = this.nuevaSeccion.trim().toUpperCase();

    if (
      !Number.isInteger(Number(this.nuevoNumeroOrden)) ||
      this.nuevoNumeroOrden <= 0 ||
      !nombres ||
      !apellidos ||
      !grado ||
      !seccion
    ) {
      this.error = 'Complete correctamente todos los campos.';
      return;
    }

    if (!this.numeroOrdenDisponible(grado, this.nuevoNumeroOrden)) {
      this.error = `El número de orden ${this.nuevoNumeroOrden} ya está registrado en ${grado}.º grado. Utilice otro número.`;
      return;
    }

    this.cargando = true;
    this.error = '';

    this.estudiantesService.agregarEstudiante(
      this.nuevoNumeroOrden,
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
        this.error = 'No se pudo registrar la estudiante. Compruebe que el número de orden no esté ocupado en ese grado.';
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
    this.error = '';
  }

  cancelarEditar(): void {
    this.mostrarEditar = false;
    this.estudianteEditando = 0;
    this.limpiarFormularioEdicion();
    this.error = '';
  }

  guardarEdicion(): void {
    const nombres = this.nombresEditados.trim();
    const apellidos = this.apellidosEditados.trim();
    const grado = this.gradoEditado.trim();
    const seccion = this.seccionEditada.trim().toUpperCase();

    if (
      !Number.isInteger(Number(this.numeroOrdenEditado)) ||
      this.numeroOrdenEditado <= 0 ||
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
      this.numeroOrdenEditado,
      this.estudianteEditando
    )) {
      this.error = `El número de orden ${this.numeroOrdenEditado} ya está registrado en ${grado}.º grado. Utilice otro número.`;
      return;
    }

    this.cargando = true;
    this.error = '';

    this.estudiantesService.editarEstudiante(
      this.estudianteEditando,
      this.numeroOrdenEditado,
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
        this.error = 'No se pudieron guardar los cambios. Compruebe que el número de orden no esté ocupado en ese grado.';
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
