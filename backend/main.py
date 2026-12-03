import os
import hmac
import re
import jwt

from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
from supabase import Client, create_client
from machine_learning.predecir import predecir_riesgo

# CONFIGURACIÓN

load_dotenv()

URL = os.getenv("SUPABASE_URL")
KEY = os.getenv("SUPABASE_KEY")
LOGIN_PASSWORD = os.getenv("LOGIN_PASSWORD")
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")

if not all([URL, KEY, LOGIN_PASSWORD, JWT_SECRET_KEY]):
    raise RuntimeError(
        "Faltan SUPABASE_URL, SUPABASE_KEY, LOGIN_PASSWORD o JWT_SECRET_KEY en .env"
    )

supabase: Client = create_client(URL, KEY)

app = FastAPI(title="Sistema de Detección de Riesgo Escolar API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# AUTENTICACIÓN JWT

bearer = HTTPBearer(auto_error=False)


def verificar_token(
    credenciales: HTTPAuthorizationCredentials | None = Depends(bearer)
):
    if not credenciales or credenciales.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Debes iniciar sesión para acceder.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    try:
        datos = jwt.decode(
            credenciales.credentials,
            JWT_SECRET_KEY,
            algorithms=["HS256"]
        )

        if datos.get("sub") != "usuario_autorizado":
            raise HTTPException(401, "Token no autorizado.")

        return datos

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401,
            detail="La sesión expiró o el token no es válido.",
            headers={"WWW-Authenticate": "Bearer"}
        )


PRIVADO = [Depends(verificar_token)]

# FUNCIONES GENERALES


def consultar(consulta):
    try:
        return consulta.execute().data or []
    except Exception as error:
        print(f"Error en Supabase: {error}")
        raise HTTPException(
            500, "No se pudo consultar la base de datos."
        ) from error


def ejecutar(consulta, mensaje, no_encontrado=None):
    try:
        respuesta = consulta.execute()

        if not respuesta.data:
            raise HTTPException(
                404 if no_encontrado else 400,
                no_encontrado or mensaje
            )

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


def normalizar_grado(grado: str) -> str:
    coincidencia = re.search(r"\d+", str(grado))
    return coincidencia.group(0) if coincidencia else str(grado).strip().lower()


# MODELOS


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


class AnalisisSalonRequest(BaseModel):
    grado: str = Field(min_length=1)
    seccion: str = Field(min_length=1)


# INICIO Y LOGIN


@app.get("/")
def inicio():
    return {
        "mensaje": "API del Sistema de Detección de Riesgo Escolar funcionando"
    }


@app.post("/auth/login")
def iniciar_sesion(datos: LoginRequest):
    if not hmac.compare_digest(datos.password, LOGIN_PASSWORD):
        raise HTTPException(401, "La contraseña es incorrecta.")

    token = jwt.encode(
        {
            "sub": "usuario_autorizado",
            "exp": datetime.now(timezone.utc) + timedelta(hours=8)
        },
        JWT_SECRET_KEY,
        algorithm="HS256"
    )

    return {"access_token": token, "token_type": "bearer"}


# ESTUDIANTES


@app.get("/estudiantes", dependencies=PRIVADO)
def obtener_estudiantes():
    return consultar(
        supabase.table("estudiantes")
        .select("*")
        .order("numero_orden")
    )


@app.post("/estudiantes", dependencies=PRIVADO)
def agregar_estudiante(estudiante: EstudianteRequest):
    datos = estudiante.model_dump()
    datos["riesgo"] = "Sin analizar"

    return ejecutar(
        supabase.table("estudiantes").insert(datos),
        "No se pudo agregar la estudiante."
    )


@app.put("/estudiantes/{estudiante_id}", dependencies=PRIVADO)
def editar_estudiante(estudiante_id: int, estudiante: EstudianteRequest):
    return ejecutar(
        supabase.table("estudiantes")
        .update(estudiante.model_dump())
        .eq("id", estudiante_id)
        .select("*"),
        "No se pudo editar la estudiante.",
        "Estudiante no encontrada."
    )


@app.delete("/estudiantes/{estudiante_id}", dependencies=PRIVADO)
def eliminar_estudiante(estudiante_id: int):
    ejecutar(
        supabase.table("estudiantes")
        .delete()
        .eq("id", estudiante_id)
        .select("id"),
        "No se pudo eliminar la estudiante.",
        "Estudiante no encontrada."
    )
    return {"mensaje": "Estudiante eliminada correctamente"}


# CURSOS


@app.get("/cursos", dependencies=PRIVADO)
def obtener_cursos():
    return obtener("cursos")


@app.post("/cursos", dependencies=PRIVADO)
def agregar_curso(curso: CursoRequest):
    return ejecutar(
        supabase.table("cursos").insert(curso.model_dump()),
        "No se pudo agregar el curso."
    )


@app.put("/cursos/{curso_id}", dependencies=PRIVADO)
def editar_curso(curso_id: int, curso: CursoRequest):
    return ejecutar(
        supabase.table("cursos")
        .update(curso.model_dump())
        .eq("id", curso_id)
        .select("*"),
        "No se pudo editar el curso.",
        "Curso no encontrado."
    )


@app.delete("/cursos/{curso_id}", dependencies=PRIVADO)
def eliminar_curso(curso_id: int):
    ejecutar(
        supabase.table("cursos")
        .delete()
        .eq("id", curso_id)
        .select("id"),
        "No se pudo eliminar el curso.",
        "Curso no encontrado."
    )
    return {"mensaje": "Curso eliminado correctamente"}


# NOTAS


@app.get(
    "/notas/estudiante/{estudiante_id}/semestre/{semestre}",
    dependencies=PRIVADO
)
def obtener_notas_semestre(estudiante_id: int, semestre: int):
    if not 1 <= semestre <= 4:
        raise HTTPException(400, "El semestre debe estar entre 1 y 4.")

    return obtener(
        "notas",
        estudiante_id=estudiante_id,
        semestre=semestre
    )


@app.get("/notas/estudiante/{estudiante_id}", dependencies=PRIVADO)
def obtener_todas_las_notas(estudiante_id: int):
    return consultar(
        supabase.table("notas")
        .select("*")
        .eq("estudiante_id", estudiante_id)
        .order("semestre")
        .order("curso_id")
    )


@app.post("/notas", dependencies=PRIVADO)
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
            .select("*")
        )
    else:
        consulta = supabase.table("notas").insert(datos)

    return ejecutar(consulta, "No se pudo guardar la nota.")


@app.delete(
    "/notas/{estudiante_id}/{curso_id}/{semestre}",
    dependencies=PRIVADO
)
def eliminar_nota(estudiante_id: int, curso_id: int, semestre: int):
    ejecutar(
        supabase.table("notas")
        .delete()
        .eq("estudiante_id", estudiante_id)
        .eq("curso_id", curso_id)
        .eq("semestre", semestre)
        .select("id"),
        "No se pudo eliminar la nota.",
        "Nota no encontrada."
    )
    return {"mensaje": "Nota eliminada correctamente"}


# ASISTENCIAS


@app.get(
    "/asistencias/estudiante/{estudiante_id}",
    dependencies=PRIVADO
)
def obtener_asistencias(estudiante_id: int):
    return consultar(
        supabase.table("asistencias")
        .select("*")
        .eq("estudiante_id", estudiante_id)
        .order("fecha", desc=True)
    )


@app.get(
    "/asistencias/estudiante/{estudiante_id}/semestre/{semestre}",
    dependencies=PRIVADO
)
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


@app.post("/asistencias", dependencies=PRIVADO)
def registrar_asistencia(asistencia: AsistenciaRequest):
    if asistencia.estado not in ("Asistió", "Inasistió"):
        raise HTTPException(
            400, "El estado debe ser 'Asistió' o 'Inasistió'."
        )

    existentes = obtener(
        "asistencias",
        "id",
        estudiante_id=asistencia.estudiante_id,
        fecha=asistencia.fecha,
        semestre=asistencia.semestre
    )

    if existentes:
        consulta = (
            supabase.table("asistencias")
            .update({
                "estado": asistencia.estado,
                "observacion": asistencia.observacion
            })
            .eq("id", existentes[0]["id"])
            .select("*")
        )
    else:
        consulta = supabase.table("asistencias").insert(
            asistencia.model_dump()
        )

    return ejecutar(consulta, "No se pudo guardar la asistencia.")


@app.delete(
    "/asistencias/{estudiante_id}/{fecha}/{semestre}",
    dependencies=PRIVADO
)
def eliminar_asistencia(estudiante_id: int, fecha: str, semestre: int):
    ejecutar(
        supabase.table("asistencias")
        .delete()
        .eq("estudiante_id", estudiante_id)
        .eq("fecha", fecha)
        .eq("semestre", semestre)
        .select("id"),
        "No se pudo eliminar la asistencia.",
        "Asistencia no encontrada."
    )
    return {"mensaje": "Asistencia eliminada correctamente"}


# OBSERVACIONES


@app.get(
    "/observaciones/estudiante/{estudiante_id}",
    dependencies=PRIVADO
)
def obtener_observaciones(estudiante_id: int):
    return consultar(
        supabase.table("observaciones")
        .select("*")
        .eq("estudiante_id", estudiante_id)
        .order("fecha", desc=True)
    )


@app.post("/observaciones", dependencies=PRIVADO)
def agregar_observacion(observacion: ObservacionRequest):
    return ejecutar(
        supabase.table("observaciones").insert(
            observacion.model_dump(exclude_none=True)
        ),
        "No se pudo guardar la observación."
    )


@app.delete(
    "/observaciones/{observacion_id}",
    dependencies=PRIVADO
)
def eliminar_observacion(observacion_id: int):
    ejecutar(
        supabase.table("observaciones")
        .delete()
        .eq("id", observacion_id)
        .select("id"),
        "No se pudo eliminar la observación.",
        "Observación no encontrada."
    )
    return {"mensaje": "Observación eliminada correctamente"}


# PROCESAMIENTO DE RIESGO


def procesar_riesgo(estudiante_id: int):
    estudiante = obtener("estudiantes", "id", id=estudiante_id)

    if not estudiante:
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
            422, "La estudiante no tiene calificaciones registradas."
        )

    if not asistencias:
        raise HTTPException(
            422, "La estudiante no tiene asistencias registradas."
        )

    porcentaje = (
        sum(a["estado"] == "Asistió" for a in asistencias)
        / len(asistencias)
    ) * 100

    promedio = sum(calificaciones) / len(calificaciones)

    ultimas_notas = {}

    for nota in notas:
        curso_id = nota["curso_id"]

        if curso_id not in ultimas_notas and nota["calificacion"] is not None:
            ultimas_notas[curso_id] = float(nota["calificacion"])

    desaprobados = sum(
        nota < 11 for nota in ultimas_notas.values()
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
        .eq("id", estudiante_id)
        .select("id"),
        "No se pudo actualizar el riesgo.",
        "Estudiante no encontrada."
    )

    return {
        "estudiante_id": estudiante_id,
        **resultado
    }


# ANÁLISIS INDIVIDUAL


@app.post(
    "/machine-learning/predecir/{estudiante_id}",
    dependencies=PRIVADO
)
def analizar_riesgo(estudiante_id: int):
    resultado = procesar_riesgo(estudiante_id)

    return {
        "mensaje": "Análisis realizado correctamente.",
        **resultado
    }


# ANÁLISIS DE TODO EL SALÓN


@app.post(
    "/machine-learning/predecir-salon",
    dependencies=PRIVADO
)
def analizar_riesgo_salon(datos: AnalisisSalonRequest):
    grado = normalizar_grado(datos.grado)
    seccion = datos.seccion.strip().upper()

    estudiantes = consultar(
        supabase.table("estudiantes")
        .select("id, numero_orden, nombres, apellidos, grado, seccion")
        .order("numero_orden")
    )

    estudiantes = [
        e for e in estudiantes
        if normalizar_grado(e["grado"]) == grado
        and str(e["seccion"]).strip().upper() == seccion
    ]

    if not estudiantes:
        raise HTTPException(
            404,
            "No se encontraron estudiantes en el grado y sección seleccionados."
        )

    resultados = []
    bajo = 0
    medio = 0
    alto = 0
    sin_analizar = 0

    for estudiante in estudiantes:
        estudiante_id = estudiante["id"]

        try:
            resultado = procesar_riesgo(estudiante_id)
            riesgo = resultado["riesgo"]

            if riesgo == "Bajo":
                bajo += 1
            elif riesgo == "Medio":
                medio += 1
            elif riesgo == "Alto":
                alto += 1
            else:
                riesgo = "Sin analizar"
                sin_analizar += 1

            resultados.append({
                "estudiante_id": estudiante_id,
                "numero_orden": estudiante["numero_orden"],
                "nombres": estudiante["nombres"],
                "apellidos": estudiante["apellidos"],
                "riesgo": riesgo,
                "error": None
            })

        except HTTPException as error:
            sin_analizar += 1

            resultados.append({
                "estudiante_id": estudiante_id,
                "numero_orden": estudiante["numero_orden"],
                "nombres": estudiante["nombres"],
                "apellidos": estudiante["apellidos"],
                "riesgo": "Sin analizar",
                "error": str(error.detail)
            })

        except Exception as error:
            print(
                f"Error al analizar estudiante {estudiante_id}: {error}"
            )
            sin_analizar += 1

            resultados.append({
                "estudiante_id": estudiante_id,
                "numero_orden": estudiante["numero_orden"],
                "nombres": estudiante["nombres"],
                "apellidos": estudiante["apellidos"],
                "riesgo": "Sin analizar",
                "error": "Ocurrió un error al procesar el análisis."
            })

    return {
        "mensaje": "Análisis del salón finalizado.",
        "grado": datos.grado,
        "seccion": datos.seccion,
        "total": len(estudiantes),
        "bajo": bajo,
        "medio": medio,
        "alto": alto,
        "sin_analizar": sin_analizar,
        "resultados": resultados
    }
