
import os
import hmac
import jwt

from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from supabase import Client, create_client
from machine_learning.predecir import predecir_riesgo


# CONFIGURACIÓN
load_dotenv()

URL = os.getenv("SUPABASE_URL")
KEY = os.getenv("SUPABASE_KEY")
LOGIN_PASSWORD = os.getenv("LOGIN_PASSWORD")
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")

if not URL or not KEY:
    raise RuntimeError("Faltan SUPABASE_URL o SUPABASE_KEY en .env")

if not LOGIN_PASSWORD or not JWT_SECRET_KEY:
    raise RuntimeError("Faltan LOGIN_PASSWORD o JWT_SECRET_KEY en .env")

supabase: Client = create_client(URL, KEY)

app = FastAPI(title="Sistema de Detección de Riesgo Escolar API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# FUNCIONES GENERALES
def consultar(consulta):
    try:
        return consulta.execute().data or []
    except Exception as error:
        print(f"Error en Supabase: {error}")
        raise HTTPException(
            status_code=500,
            detail="No se pudo consultar la base de datos."
        ) from error


def ejecutar(consulta, mensaje, no_encontrado=None):
    try:
        respuesta = consulta.execute()

        if not respuesta.data:
            if no_encontrado:
                raise HTTPException(404, no_encontrado)
            raise HTTPException(400, mensaje)

        return respuesta.data[0]

    except HTTPException:
        raise
    except Exception as error:
        print(f"Error en Supabase: {error}")
        raise HTTPException(500, mensaje) from error


def obtener(tabla, columnas="*", **filtros):
    consulta = supabase.table(tabla).select(columnas)

    for campo, valor in filtros.items():
        consulta = consulta.eq(campo, valor)

    return consultar(consulta)


# MODELOS DE DATOS
class LoginRequest(BaseModel):
    password: str = Field(min_length=1)


class CursoRequest(BaseModel):
    nombre: str = Field(min_length=1)
    grado: str = Field(min_length=1)


class EstudianteRequest(BaseModel):
    numero_orden: int = Field(gt=0)
    nombres: str = Field(min_length=1)
    apellidos: str = Field(min_length=1)
    grado: str = Field(min_length=1)
    seccion: str = Field(min_length=1)


class NotaRequest(BaseModel):
    estudiante_id: int = Field(gt=0)
    curso_id: int = Field(gt=0)
    semestre: int = Field(ge=1, le=4)
    calificacion: float | None = Field(default=None, ge=0, le=20)


class AsistenciaRequest(BaseModel):
    estudiante_id: int = Field(gt=0)
    fecha: str = Field(min_length=1)
    estado: str
    observacion: str | None = None
    semestre: int = Field(ge=1, le=4)


class ObservacionRequest(BaseModel):
    estudiante_id: int = Field(gt=0)
    observacion: str = Field(min_length=1)
    fecha: str | None = None


# INICIO
@app.get("/")
def inicio():
    return {
        "mensaje": "API del Sistema de Detección de Riesgo Escolar funcionando"
    }


# AUTENTICACIÓN
@app.post("/auth/login")
def iniciar_sesion(datos: LoginRequest):

    if not hmac.compare_digest(datos.password, LOGIN_PASSWORD):
        raise HTTPException(
            status_code=401,
            detail="La contraseña es incorrecta."
        )

    token = jwt.encode(
        {
            "sub": "usuario_autorizado",
            "exp": datetime.now(timezone.utc) + timedelta(hours=8)
        },
        JWT_SECRET_KEY,
        algorithm="HS256"
    )

    return {
        "access_token": token,
        "token_type": "bearer"
    }


# ESTUDIANTES
@app.get("/estudiantes")
def obtener_estudiantes():
    return consultar(
        supabase.table("estudiantes")
        .select("*")
        .order("numero_orden")
    )


@app.post("/estudiantes")
def agregar_estudiante(estudiante: EstudianteRequest):
    datos = estudiante.model_dump()
    datos["riesgo"] = "Sin analizar"

    return ejecutar(
        supabase.table("estudiantes").insert(datos),
        "No se pudo agregar la estudiante."
    )


@app.put("/estudiantes/{estudiante_id}")
def editar_estudiante(estudiante_id: int, estudiante: EstudianteRequest):
    return ejecutar(
        supabase.table("estudiantes")
        .update(estudiante.model_dump())
        .eq("id", estudiante_id),
        "No se pudo editar la estudiante.",
        "Estudiante no encontrada."
    )


@app.delete("/estudiantes/{estudiante_id}")
def eliminar_estudiante(estudiante_id: int):
    ejecutar(
        supabase.table("estudiantes")
        .delete()
        .eq("id", estudiante_id),
        "No se pudo eliminar la estudiante.",
        "Estudiante no encontrada."
    )

    return {"mensaje": "Estudiante eliminada correctamente"}


# CURSOS
@app.get("/cursos")
def obtener_cursos():
    return obtener("cursos")


@app.post("/cursos")
def agregar_curso(curso: CursoRequest):
    return ejecutar(
        supabase.table("cursos").insert(curso.model_dump()),
        "No se pudo agregar el curso."
    )


@app.put("/cursos/{curso_id}")
def editar_curso(curso_id: int, curso: CursoRequest):
    return ejecutar(
        supabase.table("cursos")
        .update(curso.model_dump())
        .eq("id", curso_id),
        "No se pudo editar el curso.",
        "Curso no encontrado."
    )


@app.delete("/cursos/{curso_id}")
def eliminar_curso(curso_id: int):
    ejecutar(
        supabase.table("cursos")
        .delete()
        .eq("id", curso_id),
        "No se pudo eliminar el curso.",
        "Curso no encontrado."
    )

    return {"mensaje": "Curso eliminado correctamente"}


# NOTAS
@app.get("/notas/estudiante/{estudiante_id}/semestre/{semestre}")
def obtener_notas_semestre(estudiante_id: int, semestre: int):
    if not 1 <= semestre <= 4:
        raise HTTPException(400, "El semestre debe estar entre 1 y 4.")

    return obtener(
        "notas",
        estudiante_id=estudiante_id,
        semestre=semestre
    )


@app.get("/notas/estudiante/{estudiante_id}")
def obtener_todas_las_notas(estudiante_id: int):
    return consultar(
        supabase.table("notas")
        .select("*")
        .eq("estudiante_id", estudiante_id)
        .order("semestre")
        .order("curso_id")
    )


@app.post("/notas")
def guardar_nota(nota: NotaRequest):
    datos = nota.model_dump()

    existentes = obtener(
        "notas",
        "id",
        estudiante_id=nota.estudiante_id,
        curso_id=nota.curso_id,
        semestre=nota.semestre
    )

    if existentes:
        consulta = (
            supabase.table("notas")
            .update({"calificacion": nota.calificacion})
            .eq("id", existentes[0]["id"])
        )
    else:
        consulta = supabase.table("notas").insert(datos)

    return ejecutar(
        consulta,
        "No se pudo guardar la nota."
    )


@app.delete("/notas/{estudiante_id}/{curso_id}/{semestre}")
def eliminar_nota(estudiante_id: int, curso_id: int, semestre: int):
    ejecutar(
        supabase.table("notas")
        .delete()
        .eq("estudiante_id", estudiante_id)
        .eq("curso_id", curso_id)
        .eq("semestre", semestre),
        "No se pudo eliminar la nota.",
        "Nota no encontrada."
    )

    return {"mensaje": "Nota eliminada correctamente"}


# ASISTENCIAS
@app.get("/asistencias/estudiante/{estudiante_id}")
def obtener_asistencias(estudiante_id: int):
    return consultar(
        supabase.table("asistencias")
        .select("*")
        .eq("estudiante_id", estudiante_id)
        .order("fecha", desc=True)
    )


@app.get("/asistencias/estudiante/{estudiante_id}/semestre/{semestre}")
def obtener_asistencias_semestre(estudiante_id: int, semestre: int):
    if not 1 <= semestre <= 4:
        raise HTTPException(400, "El semestre debe estar entre 1 y 4.")

    return consultar(
        supabase.table("asistencias")
        .select("*")
        .eq("estudiante_id", estudiante_id)
        .eq("semestre", semestre)
        .order("fecha", desc=True)
    )


@app.post("/asistencias")
def registrar_asistencia(asistencia: AsistenciaRequest):
    if asistencia.estado not in ("Asistió", "Inasistió"):
        raise HTTPException(
            400,
            "El estado debe ser 'Asistió' o 'Inasistió'."
        )

    # Buscar por estudiante, fecha y semestre.
    existentes = obtener(
        "asistencias",
        "id",
        estudiante_id=asistencia.estudiante_id,
        fecha=asistencia.fecha,
        semestre=asistencia.semestre
    )

    datos = asistencia.model_dump()

    if existentes:
        consulta = (
            supabase.table("asistencias")
            .update({
                "estado": asistencia.estado,
                "observacion": asistencia.observacion
            })
            .eq("id", existentes[0]["id"])
        )
    else:
        consulta = supabase.table("asistencias").insert(datos)

    return ejecutar(
        consulta,
        "No se pudo guardar la asistencia."
    )


@app.delete("/asistencias/{estudiante_id}/{fecha}/{semestre}")
def eliminar_asistencia(
    estudiante_id: int,
    fecha: str,
    semestre: int
):
    ejecutar(
        supabase.table("asistencias")
        .delete()
        .eq("estudiante_id", estudiante_id)
        .eq("fecha", fecha)
        .eq("semestre", semestre),
        "No se pudo eliminar la asistencia.",
        "Asistencia no encontrada."
    )

    return {"mensaje": "Asistencia eliminada correctamente"}


# OBSERVACIONES
@app.get("/observaciones/estudiante/{estudiante_id}")
def obtener_observaciones(estudiante_id: int):
    return consultar(
        supabase.table("observaciones")
        .select("*")
        .eq("estudiante_id", estudiante_id)
        .order("fecha", desc=True)
    )


@app.post("/observaciones")
def agregar_observacion(observacion: ObservacionRequest):
    return ejecutar(
        supabase.table("observaciones")
        .insert(observacion.model_dump(exclude_none=True)),
        "No se pudo guardar la observación."
    )


@app.delete("/observaciones/{observacion_id}")
def eliminar_observacion(observacion_id: int):
    ejecutar(
        supabase.table("observaciones")
        .delete()
        .eq("id", observacion_id),
        "No se pudo eliminar la observación.",
        "Observación no encontrada."
    )

    return {"mensaje": "Observación eliminada correctamente"}


# MACHINE LEARNING
@app.post("/machine-learning/predecir/{estudiante_id}")
def analizar_riesgo(estudiante_id: int):

    if not obtener("estudiantes", "id", id=estudiante_id):
        raise HTTPException(404, "Estudiante no encontrada.")

    notas = consultar(
        supabase.table("notas")
        .select("curso_id, semestre, calificacion")
        .eq("estudiante_id", estudiante_id)
        .order("semestre", desc=True)
    )

    asistencias = obtener(
        "asistencias",
        "estado",
        estudiante_id=estudiante_id
    )

    observaciones = obtener(
        "observaciones",
        "id",
        estudiante_id=estudiante_id
    )

    calificaciones = [
        float(n["calificacion"])
        for n in notas
        if n["calificacion"] is not None
    ]

    if not calificaciones:
        raise HTTPException(
            422,
            "La estudiante no tiene calificaciones registradas."
        )

    if not asistencias:
        raise HTTPException(
            422,
            "La estudiante no tiene asistencias registradas."
        )

    total = len(asistencias)
    presentes = sum(
        a["estado"] == "Asistió"
        for a in asistencias
    )

    porcentaje = presentes / total * 100
    promedio = sum(calificaciones) / len(calificaciones)

    # Obtener la última calificación de cada curso.
    ultimas_notas = {}

    for nota in notas:
        curso = nota["curso_id"]

        if curso not in ultimas_notas and nota["calificacion"] is not None:
            ultimas_notas[curso] = float(nota["calificacion"])

    desaprobados = sum(
        nota < 11
        for nota in ultimas_notas.values()
    )

    resultado = predecir_riesgo(
        asistencia=porcentaje,
        promedio=promedio,
        cursos_desaprobados=desaprobados,
        observaciones=len(observaciones)
    )

    ejecutar(
        supabase.table("estudiantes")
        .update({"riesgo": resultado["riesgo"]})
        .eq("id", estudiante_id),
        "No se pudo actualizar el riesgo.",
        "Estudiante no encontrada."
    )

    return {
        "mensaje": "Análisis realizado correctamente.",
        "estudiante_id": estudiante_id,
        **resultado
    }
