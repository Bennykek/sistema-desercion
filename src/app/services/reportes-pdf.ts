
import { Injectable } from '@angular/core';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import { Estudiante } from './estudiantes';
import { Asistencia } from './asistencias';
import { Nota } from './notas';
import { Observacion } from './observaciones';
import { Curso } from './cursos';

@Injectable({ providedIn: 'root' })
export class ReportesPdfService {

  private readonly LOGO_URL = '/logo-mercedes.png';

  private async cargarLogo(): Promise<string | null> {
    try {
      const respuesta = await fetch(this.LOGO_URL);

      if (!respuesta.ok) {
        console.warn('No se pudo cargar el logotipo:', this.LOGO_URL);
        return null;
      }

      const archivo = await respuesta.blob();

      return await new Promise((resolve) => {
        const lector = new FileReader();

        lector.onload = () => {
          resolve(
            typeof lector.result === 'string'
              ? lector.result
              : null
          );
        };

        lector.onerror = () => resolve(null);
        lector.readAsDataURL(archivo);
      });
    } catch (error) {
      console.error('Error al cargar el logotipo:', error);
      return null;
    }
  }

  private async crearDocumento(
    titulo: string,
    subtitulo: string
  ): Promise<jsPDF> {
    const pdf = new jsPDF();
    const anchoPagina = pdf.internal.pageSize.getWidth();
    const centro = anchoPagina / 2;

    const logo = await this.cargarLogo();

    // LOGOTIPO CENTRADO EN LA PARTE SUPERIOR

    if (logo) {
      const anchoLogo = 22;
      const altoLogo = 22;

      pdf.addImage(
        logo,
        'PNG',
        centro - anchoLogo / 2,
        7,
        anchoLogo,
        altoLogo
      );
    }

    // NOMBRE DE LA INSTITUCIÓN

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(23, 59, 112);

    pdf.text(
      'I.E. NUESTRA SEÑORA DE LAS MERCEDES',
      centro,
      37,
      { align: 'center' }
    );

    // TÍTULO DEL REPORTE

    pdf.setFontSize(12);
    pdf.setTextColor(45, 60, 80);

    pdf.text(
      titulo,
      centro,
      46,
      { align: 'center' }
    );

    // SUBTÍTULO Y FECHA

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(90, 100, 115);

    pdf.text(
      subtitulo,
      centro,
      53,
      { align: 'center' }
    );

    pdf.text(
      `Fecha de emisión: ${new Date().toLocaleDateString('es-PE')}`,
      centro,
      59,
      { align: 'center' }
    );

    return pdf;
  }

  private finalizar(pdf: jsPDF, nombre: string): void {
    const paginas = pdf.getNumberOfPages();
    const anchoPagina = pdf.internal.pageSize.getWidth();

    for (let i = 1; i <= paginas; i++) {
      pdf.setPage(i);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(120, 120, 120);

      pdf.text(
        `Sistema de Detección de Riesgo Escolar | Página ${i} de ${paginas}`,
        anchoPagina / 2,
        287,
        { align: 'center' }
      );
    }

    pdf.save(nombre);
  }

  private nombreArchivo(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase();
  }

  async exportarEstudiantes(estudiantes: Estudiante[]): Promise<void> {
    const pdf = await this.crearDocumento(
      'REPORTE GENERAL DE ESTUDIANTES',
      `Total de estudiantes: ${estudiantes.length}`
    );

    autoTable(pdf, {
      startY: 68,
      head: [['N.º', 'Apellidos y nombres', 'Grado', 'Sección', 'Nivel de riesgo']],
      body: estudiantes.map(e => [
        String(e.numeroOrden),
        `${e.apellidos}, ${e.nombres}`,
        e.grado,
        e.seccion,
        e.riesgo || 'Sin analizar'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [23, 59, 112] },
      styles: { fontSize: 8, cellPadding: 3 },
      columnStyles: { 0: { cellWidth: 13 } }
    });

    this.finalizar(pdf, 'reporte_estudiantes.pdf');
  }

  async exportarAlertas(estudiantes: Estudiante[]): Promise<void> {
    const alertas = estudiantes.filter(e => {
      const riesgo = (e.riesgo || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

      return riesgo.includes('medio') || riesgo.includes('alto');
    });

    const pdf = await this.crearDocumento(
      'REPORTE DE ALERTAS DE RIESGO',
      `Estudiantes con riesgo medio o alto: ${alertas.length}`
    );

    autoTable(pdf, {
      startY: 68,
      head: [['N.º', 'Apellidos y nombres', 'Grado', 'Sección', 'Nivel de riesgo']],
      body: alertas.map(e => [
        String(e.numeroOrden),
        `${e.apellidos}, ${e.nombres}`,
        e.grado,
        e.seccion,
        e.riesgo || 'Sin analizar'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [180, 55, 60] },
      styles: { fontSize: 8, cellPadding: 3 }
    });

    this.finalizar(pdf, 'reporte_alertas_riesgo.pdf');
  }

  async exportarAsistencia(
    estudiante: Estudiante,
    asistencias: Asistencia[]
  ): Promise<void> {
    const presentes = asistencias.filter(
      a => a.estado === 'Asistió'
    ).length;

    const porcentaje = asistencias.length
      ? (presentes / asistencias.length * 100).toFixed(1)
      : '0.0';

    const pdf = await this.crearDocumento(
      'HISTORIAL DE ASISTENCIA',
      `${estudiante.apellidos}, ${estudiante.nombres}`
    );

    pdf.setFontSize(10);
    pdf.setTextColor(40, 50, 65);

    pdf.text(
      `Grado: ${estudiante.grado} | Sección: ${estudiante.seccion}`,
      14,
      70
    );

    pdf.text(`Asistencias: ${presentes}`, 14, 78);
    pdf.text(
      `Inasistencias: ${asistencias.length - presentes}`,
      14,
      86
    );
    pdf.text(`Porcentaje de asistencia: ${porcentaje}%`, 14, 94);

    autoTable(pdf, {
      startY: 102,
      head: [['Fecha', 'Semestre', 'Estado', 'Observación']],
      body: asistencias.map(a => [
        a.fecha,
        String(a.semestre),
        a.estado,
        a.observacion || '-'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [23, 59, 112] },
      styles: { fontSize: 8, cellPadding: 3 }
    });

    this.finalizar(
      pdf,
      `asistencia_${this.nombreArchivo(estudiante.apellidos)}.pdf`
    );
  }

  async exportarReporteIntegral(
    estudiante: Estudiante,
    asistencias: Asistencia[],
    notas: Nota[],
    observaciones: Observacion[],
    cursos: Curso[]
  ): Promise<void> {
    const pdf = await this.crearDocumento(
      'REPORTE ACADÉMICO INTEGRAL',
      `${estudiante.apellidos}, ${estudiante.nombres}`
    );

    pdf.setFontSize(10);
    pdf.setTextColor(40, 50, 65);

    pdf.text(
      `N.º de orden: ${estudiante.numeroOrden}`,
      14,
      70
    );

    pdf.text(
      `Grado: ${estudiante.grado} | Sección: ${estudiante.seccion}`,
      14,
      78
    );

    pdf.text(
      `Nivel de riesgo: ${estudiante.riesgo || 'Sin analizar'}`,
      14,
      86
    );

    const presentes = asistencias.filter(
      a => a.estado === 'Asistió'
    ).length;

    const porcentaje = asistencias.length
      ? (presentes / asistencias.length * 100).toFixed(1)
      : '0.0';

    pdf.setFont('helvetica', 'bold');
    pdf.text('1. RESUMEN DE ASISTENCIA', 14, 99);

    pdf.setFont('helvetica', 'normal');
    pdf.text(
      `Registros: ${asistencias.length} | Asistencias: ${presentes} | Inasistencias: ${asistencias.length - presentes} | Asistencia: ${porcentaje}%`,
      14,
      106
    );

    autoTable(pdf, {
      startY: 112,
      head: [['Fecha', 'Semestre', 'Estado', 'Observación']],
      body: asistencias.map(a => [
        a.fecha,
        String(a.semestre),
        a.estado,
        a.observacion || '-'
      ]),
      theme: 'grid',
      headStyles: { fillColor: [23, 59, 112] },
      styles: { fontSize: 8, cellPadding: 2 }
    });

    let y = (pdf as any).lastAutoTable?.finalY + 12 || 130;

    if (y > 255) {
      pdf.addPage();
      y = 20;
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.text('2. CALIFICACIONES', 14, y);

    const nombresCursos = new Map(
      cursos.map(c => [c.id, c.nombre])
    );

    autoTable(pdf, {
      startY: y + 6,
      head: [['Curso', 'Semestre', 'Calificación']],
      body: notas.map(n => [
        nombresCursos.get(n.cursoId) || `Curso ${n.cursoId}`,
        String(n.semestre),
        n.calificacion === null
          ? 'Sin nota'
          : `${n.calificacion}/20`
      ]),
      theme: 'grid',
      headStyles: { fillColor: [23, 59, 112] },
      styles: { fontSize: 8, cellPadding: 2 }
    });

    y = (pdf as any).lastAutoTable?.finalY + 12 || y + 20;

    if (y > 255) {
      pdf.addPage();
      y = 20;
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.text('3. OBSERVACIONES', 14, y);

    autoTable(pdf, {
      startY: y + 6,
      head: [['Fecha', 'Observación']],
      body: observaciones.map(o => [
        o.fecha,
        o.observacion
      ]),
      theme: 'grid',
      headStyles: { fillColor: [23, 59, 112] },
      styles: { fontSize: 8, cellPadding: 3 }
    });

    this.finalizar(
      pdf,
      `reporte_integral_${this.nombreArchivo(estudiante.apellidos)}.pdf`
    );
  }
}
