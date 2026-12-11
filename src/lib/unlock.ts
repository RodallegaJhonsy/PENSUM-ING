import { normalizarRequisitos, pensum, pensumPorCodigo } from '@/data/pensum';
import { EPSILON, obtenerDefinitivaIntento } from '@/lib/grades';
import type { EstadoDerivado, Intento, Materia, ProgresoMateria } from '@/lib/types';

export function obtenerUltimoIntento(progreso?: ProgresoMateria): Intento | null {
  if (!progreso || progreso.intentos.length === 0) return null;
  return progreso.intentos[progreso.intentos.length - 1] ?? null;
}

export function obtenerDefinitivaActual(progreso?: ProgresoMateria): number | null {
  const ultimo = obtenerUltimoIntento(progreso);
  if (!ultimo) return null;
  return obtenerDefinitivaIntento(ultimo);
}

export function materiaEstaAprobada(
  progreso: ProgresoMateria | undefined,
  notaMinima = 60
): boolean {
  if (!progreso) return false;
  // Una materia se considera aprobada si su intento más reciente tiene definitiva >= notaMinima
  // (o algún intento fue aprobado y el último no es un intento activo/perdido que lo reemplace)
  const definitiva = obtenerDefinitivaActual(progreso);
  return definitiva !== null && definitiva >= notaMinima - EPSILON;
}

export function obtenerAprobadas(
  progresoMapa: Record<string, ProgresoMateria>,
  notaMinima = 60
): Set<string> {
  const aprobadas = new Set<string>();
  for (const [codigo, prog] of Object.entries(progresoMapa)) {
    if (materiaEstaAprobada(prog, notaMinima)) {
      aprobadas.add(codigo);
    }
  }
  return aprobadas;
}

export function obtenerRequisitosFaltantes(
  materia: Materia,
  progresoMapa: Record<string, ProgresoMateria>,
  notaMinima = 60
): string[] {
  const requisitos = normalizarRequisitos(materia);
  const faltantes: string[] = [];

  for (const req of requisitos) {
    const progReq = progresoMapa[req.codigo];
    if (req.tipo === 'R') {
      if (!materiaEstaAprobada(progReq, notaMinima)) {
        faltantes.push(req.codigo);
      }
    } else if (req.tipo === 'C') {
      // Correquisito: debe estar aprobada o cursando
      const aprobada = materiaEstaAprobada(progReq, notaMinima);
      const cursando = progReq?.estado === 'cursando';
      if (!aprobada && !cursando) {
        faltantes.push(req.codigo);
      }
    } else if (req.tipo === 'N') {
      const def = obtenerDefinitivaActual(progReq);
      const minReq = req.notaMinima ?? notaMinima;
      if (def === null || def < minReq - EPSILON) {
        faltantes.push(req.codigo);
      }
    }
  }

  return faltantes;
}

export function calcularEstadoMateria(
  materia: Materia,
  progresoMapa: Record<string, ProgresoMateria>,
  notaMinima = 60
): EstadoDerivado {
  const progreso = progresoMapa[materia.codigo];
  const definitiva = obtenerDefinitivaActual(progreso);

  if (definitiva !== null) {
    if (definitiva >= notaMinima - EPSILON) {
      return 'aprobada';
    }
    // Si tiene definitiva < notaMinima pero el usuario la marcó como "cursando" (repitiendo sin nueva definitiva aún)
    if (progreso?.estado === 'cursando') {
      return 'cursando';
    }
    return 'perdida';
  }

  if (progreso?.estado === 'cursando') {
    return 'cursando';
  }

  // Si hubo intentos anteriores perdidos y no está cursando, sigue en estado "perdida"
  if (progreso && progreso.intentos.length > 0) {
    const algunPerdido = progreso.intentos.some((int) => {
      const d = obtenerDefinitivaIntento(int);
      return d !== null && d < notaMinima - EPSILON;
    });
    if (algunPerdido) return 'perdida';
  }

  const faltantes = obtenerRequisitosFaltantes(materia, progresoMapa, notaMinima);
  return faltantes.length === 0 ? 'disponible' : 'bloqueada';
}

export function calcularTodosLosEstados(
  materias: readonly Materia[],
  progresoMapa: Record<string, ProgresoMateria>,
  notaMinima = 60
): Record<string, EstadoDerivado> {
  const resultado: Record<string, EstadoDerivado> = {};
  for (const materia of materias) {
    resultado[materia.codigo] = calcularEstadoMateria(materia, progresoMapa, notaMinima);
  }
  return resultado;
}

export function obtenerPrerequisitosDirectos(
  codigo: string,
  materias: readonly Materia[] = pensum
): string[] {
  const m =
    materias === pensum
      ? pensumPorCodigo.get(codigo)
      : materias.find((x) => x.codigo === codigo);
  if (!m) return [];
  return normalizarRequisitos(m).map((r) => r.codigo);
}

export function obtenerDesbloqueadosDirectos(
  codigo: string,
  materias: readonly Materia[] = pensum
): string[] {
  const result: string[] = [];
  for (const m of materias) {
    const reqs = normalizarRequisitos(m);
    if (reqs.some((r) => r.codigo === codigo)) {
      result.push(m.codigo);
    }
  }
  return result;
}

/** Todos los prerequisitos transitivos hacia atrás (ancestros) */
export function obtenerPrerequisitosCadena(
  codigo: string,
  materias: readonly Materia[] = pensum
): Set<string> {
  const visitados = new Set<string>();
  const cola = [...obtenerPrerequisitosDirectos(codigo, materias)];
  while (cola.length > 0) {
    const actual = cola.shift()!;
    if (visitados.has(actual)) continue;
    visitados.add(actual);
    for (const prev of obtenerPrerequisitosDirectos(actual, materias)) {
      if (!visitados.has(prev)) cola.push(prev);
    }
  }
  return visitados;
}

/** Todas las materias que desbloquea en cadena completa hacia adelante (descendientes) */
export function obtenerDesbloqueadosCadena(
  codigo: string,
  materias: readonly Materia[] = pensum
): Set<string> {
  const visitados = new Set<string>();
  const cola = [...obtenerDesbloqueadosDirectos(codigo, materias)];
  while (cola.length > 0) {
    const actual = cola.shift()!;
    if (visitados.has(actual)) continue;
    visitados.add(actual);
    for (const next of obtenerDesbloqueadosDirectos(actual, materias)) {
      if (!visitados.has(next)) cola.push(next);
    }
  }
  return visitados;
}

/** Aristas (from -> to) dentro de la cadena relacionada a una materia activa */
export function obtenerAristasRelacionadas(
  codigo: string,
  materias: readonly Materia[] = pensum
): Array<{ from: string; to: string; direccion: 'prereq' | 'unlock' }> {
  const prereqs = obtenerPrerequisitosCadena(codigo, materias);
  const unlocks = obtenerDesbloqueadosCadena(codigo, materias);
  const aristas: Array<{ from: string; to: string; direccion: 'prereq' | 'unlock' }> = [];

  const nodosAtras = new Set<string>([...prereqs, codigo]);
  for (const destino of nodosAtras) {
    for (const origen of obtenerPrerequisitosDirectos(destino, materias)) {
      if (nodosAtras.has(origen)) {
        aristas.push({ from: origen, to: destino, direccion: 'prereq' });
      }
    }
  }

  const nodosAdelante = new Set<string>([codigo, ...unlocks]);
  for (const origen of nodosAdelante) {
    for (const destino of obtenerDesbloqueadosDirectos(origen, materias)) {
      if (nodosAdelante.has(destino)) {
        aristas.push({ from: origen, to: destino, direccion: 'unlock' });
      }
    }
  }

  return aristas;
}

/** Detecta materias que pasaron de bloqueada a disponible */
export function detectarNuevosDesbloqueos(
  estadosAnteriores: Record<string, EstadoDerivado>,
  estadosNuevos: Record<string, EstadoDerivado>,
  materias: readonly Materia[] = pensum
): Materia[] {
  return materias.filter(
    (m) =>
      estadosAnteriores[m.codigo] === 'bloqueada' &&
      estadosNuevos[m.codigo] === 'disponible'
  );
}
