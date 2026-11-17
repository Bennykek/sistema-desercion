import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Sidebar } from '../../shared/sidebar/sidebar';
import { CursosService, Curso } from '../../services/cursos';

@Component({
  selector: 'app-cursos',
  imports: [FormsModule, Sidebar],
  templateUrl: './cursos.html',
  styleUrl: './cursos.scss'
})
export class Cursos implements OnInit {

  readonly gradosDisponibles = ['1', '2', '3', '4', '5', '6'];

  grado = '';
  cursos: Curso[] = [];
  todosLosCursos: Curso[] = [];

  mostrarFormulario = false;
  mostrarEditar = false;

  nuevoCurso = '';
  cursoEditando: number | null = null;
  nombreCursoEditado = '';

  cursoPendienteEliminar: Curso | null = null;

  cargando = false;
  procesando = false;
  error = '';
  errorFormulario = '';

  constructor(
    private cursosService: CursosService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarCursos();
  }

  cargarCursos(): void {
    this.cargando = true;
    this.error = '';

    this.cursosService.obtenerCursos().subscribe({
      next: cursos => {
        this.todosLosCursos = cursos;
        this.filtrarCursos();
        this.cargando = false;
        this.actualizarVista();
      },
      error: error => {
        console.error('Error al cargar cursos:', error);
        this.error = 'No se pudieron cargar los cursos.';
        this.cargando = false;
        this.actualizarVista();
      }
    });
  }

  seleccionarGrado(grado: string): void {
    this.grado = grado;
    this.error = '';
    this.errorFormulario = '';
    this.cancelarAgregar();
    this.cancelarEditar();
    this.filtrarCursos();
  }

  volverGrados(): void {
    this.grado = '';
    this.error = '';
    this.errorFormulario = '';
    this.cancelarAgregar();
    this.cancelarEditar();
    this.filtrarCursos();
  }

  private filtrarCursos(): void {
    this.cursos = this.grado
      ? this.todosLosCursos.filter(
          curso => String(curso.grado) === this.grado
        )
      : [];
  }

  contarCursosGrado(grado: string): number {
    return this.todosLosCursos.filter(
      curso => String(curso.grado) === grado
    ).length;
  }

  formatoCursos(total: number): string {
    return `${total} ${total === 1 ? 'curso' : 'cursos'}`;
  }

  mostrarAgregarCurso(): void {
    if (this.procesando) return;

    this.nuevoCurso = '';
    this.errorFormulario = '';
    this.mostrarFormulario = true;
    this.mostrarEditar = false;
  }

  cancelarAgregar(): void {
    this.nuevoCurso = '';
    this.mostrarFormulario = false;
    this.errorFormulario = '';
  }

  agregarCurso(): void {
    if (this.procesando) return;

    const nombre = this.nuevoCurso.trim();

    if (!nombre) {
      this.errorFormulario = 'Ingresa el nombre del curso.';
      return;
    }

    if (this.nombreExiste(nombre)) {
      this.errorFormulario = 'Este curso ya está registrado en el grado seleccionado.';
      return;
    }

    this.procesando = true;
    this.errorFormulario = '';

    this.cursosService.agregarCurso(nombre, this.grado).subscribe({
      next: curso => {
        this.todosLosCursos = [...this.todosLosCursos, curso];
        this.filtrarCursos();
        this.cancelarAgregar();
        this.finalizarOperacion();
      },
      error: error => {
        console.error('Error al agregar curso:', error);
        this.errorFormulario = 'No se pudo agregar el curso.';
        this.finalizarOperacion();
      }
    });
  }

  mostrarEditarCurso(id: number): void {
    if (this.procesando) return;

    const curso = this.todosLosCursos.find(item => item.id === id);
    if (!curso) return;

    this.cursoEditando = id;
    this.nombreCursoEditado = curso.nombre;
    this.errorFormulario = '';
    this.mostrarEditar = true;
    this.mostrarFormulario = false;
  }

  cancelarEditar(): void {
    this.cursoEditando = null;
    this.nombreCursoEditado = '';
    this.mostrarEditar = false;
    this.errorFormulario = '';
  }

  guardarEdicion(): void {
    if (this.procesando || this.cursoEditando === null) return;

    const nombre = this.nombreCursoEditado.trim();

    if (!nombre) {
      this.errorFormulario = 'Ingresa el nombre del curso.';
      return;
    }

    if (this.nombreExiste(nombre, this.cursoEditando)) {
      this.errorFormulario = 'Ya existe otro curso con ese nombre en este grado.';
      return;
    }

    const id = this.cursoEditando;

    this.procesando = true;
    this.errorFormulario = '';

    this.cursosService.editarCurso(id, nombre, this.grado).subscribe({
      next: cursoActualizado => {
        this.todosLosCursos = this.todosLosCursos.map(item =>
          item.id === id ? cursoActualizado : item
        );

        this.filtrarCursos();
        this.cancelarEditar();
        this.finalizarOperacion();
      },
      error: error => {
        console.error('Error al editar curso:', error);
        this.errorFormulario = 'No se pudo editar el curso.';
        this.finalizarOperacion();
      }
    });
  }

  eliminarCurso(id: number): void {
    if (this.procesando) return;

    const curso = this.todosLosCursos.find(item => item.id === id);
    if (!curso) return;

    this.cursoPendienteEliminar = curso;
    this.error = '';
  }

  cancelarEliminar(): void {
    if (this.procesando) return;
    this.cursoPendienteEliminar = null;
  }

  confirmarEliminar(): void {
    if (this.procesando || !this.cursoPendienteEliminar) return;

    const id = this.cursoPendienteEliminar.id;

    this.procesando = true;
    this.error = '';

    this.cursosService.eliminarCurso(id).subscribe({
      next: () => {
        this.todosLosCursos = this.todosLosCursos.filter(
          curso => curso.id !== id
        );

        this.cursoPendienteEliminar = null;
        this.filtrarCursos();
        this.finalizarOperacion();
      },
      error: error => {
        console.error('Error al eliminar curso:', error);
        this.error = 'No se pudo eliminar el curso.';
        this.cursoPendienteEliminar = null;
        this.finalizarOperacion();
      }
    });
  }

  private nombreExiste(nombre: string, excluirId?: number): boolean {
    const nombreNormalizado = nombre.toLowerCase();

    return this.todosLosCursos.some(curso =>
      String(curso.grado) === this.grado &&
      curso.nombre.trim().toLowerCase() === nombreNormalizado &&
      curso.id !== excluirId
    );
  }

  private finalizarOperacion(): void {
    this.procesando = false;
    this.actualizarVista();
  }

  private actualizarVista(): void {
    this.cdr.detectChanges();
  }
}