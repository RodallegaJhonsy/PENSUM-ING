import { persistentAtom } from '@nanostores/persistent';
import { atom, computed } from 'nanostores';
import { crearProgresoInicial } from '@/data/initialProgress';
import { pensum, TOTAL_CREDITOS, TOTAL_MATERIAS } from '@/data/pensum';
import {
  calcularPromedio,
  clampNota,
  crearCortesVacios,
  redondear1Decimal,
} from '@/lib/grades';
import type {
  Ajustes,
  ExportPayload,
  Intento,
  PlantillaCorte,
  PlantillaCorteItem,
  ProgresoMateria,
} from '@/lib/types';
import {
  calcularTodosLosEstados,
  detectarNuevosDesbloqueos,
  obtenerDefinitivaActual,
} from '@/lib/unlock';

export const SCHEMA_VERSION = 1;

export const PLANTILLAS_DEFECTO: PlantillaCorte[] = [
  {
    id: 'tpl-parcial-100',
    nombre: '1 parcial (100 %)',
    items: [{ nombre: 'Parcial', porcentaje: 100 }],
  },
  {
    id: 'tpl-60-40',
    nombre: 'Parcial 60 % + Talleres 40 %',
    items: [
      { nombre: 'Parcial', porcentaje: 60 },
      { nombre: 'Talleres', porcentaje: 40 },
    ],
  },
  {
    id: 'tpl-20-30-50',
    nombre: 'Quiz 20 % + Taller 30 % + Parcial 50 %',
    items: [
      { nombre: 'Quiz', porcentaje: 20 },
      { nombre: 'Taller', porcentaje: 30 },
      { nombre: 'Parcial', porcentaje: 50 },
    ],
  },
];

export const AJUSTES_DEFECTO: Ajustes = {
  notaMinima: 60,
  pesosDefecto: [30, 30, 40],
  tema: 'dark',
  tipoPromedio: 'simple',
  plantillas: PLANTILLAS_DEFECTO,
};

function safeDecodeProgreso(value: string): Record<string, ProgresoMateria> {
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, ProgresoMateria>;
    }
  } catch {
    // ignore corrupt storage
  }
  return {};
}

function safeDecodeAjustes(value: string): Ajustes {
  try {
    const parsed = JSON.parse(value) as Partial<Ajustes>;
    if (parsed && typeof parsed === 'object') {
      return {
        notaMinima:
          typeof parsed.notaMinima === 'number' && parsed.notaMinima >= 1 && parsed.notaMinima <= 99
            ? parsed.notaMinima
            : AJUSTES_DEFECTO.notaMinima,
        pesosDefecto:
          Array.isArray(parsed.pesosDefecto) && parsed.pesosDefecto.length === 3
            ? [
                Number(parsed.pesosDefecto[0]) || 30,
                Number(parsed.pesosDefecto[1]) || 30,
                Number(parsed.pesosDefecto[2]) || 40,
              ]
            : AJUSTES_DEFECTO.pesosDefecto,
        tema:
          parsed.tema === 'dark' || parsed.tema === 'light' || parsed.tema === 'system'
            ? parsed.tema
            : AJUSTES_DEFECTO.tema,
        tipoPromedio:
          parsed.tipoPromedio === 'simple' || parsed.tipoPromedio === 'ponderado'
            ? parsed.tipoPromedio
            : AJUSTES_DEFECTO.tipoPromedio,
        plantillas:
          Array.isArray(parsed.plantillas) && parsed.plantillas.length > 0
            ? parsed.plantillas
            : PLANTILLAS_DEFECTO,
      };
    }
  } catch {
    // ignore
  }
  return AJUSTES_DEFECTO;
}

export const $progreso = persistentAtom<Record<string, ProgresoMateria>>(
  'mi-pensum:v3:progreso',
  crearProgresoInicial(),
  {
    encode: JSON.stringify,
    decode: safeDecodeProgreso,
  }
);

export const $ajustes = persistentAtom<Ajustes>(
  'mi-pensum:v1:ajustes',
  AJUSTES_DEFECTO,
  {
    encode: JSON.stringify,
    decode: safeDecodeAjustes,
  }
);

export interface ToastMessage {
  id: string;
  texto: string;
  tipo: 'unlock' | 'success' | 'info' | 'warning';
}

export const $materiaActiva = atom<string | null>(null);
export const $toasts = atom<ToastMessage[]>([]);
export const $recienDesbloqueadas = atom<string[]>([]);
export const $confettiTrigger = atom<number>(0);

export function agregarToast(texto: string, tipo: ToastMessage['tipo'] = 'info'): void {
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  $toasts.set([...$toasts.get(), { id, texto, tipo }]);
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      $toasts.set($toasts.get().filter((t) => t.id !== id));
    }, 4500);
  }
}

export function cerrarToast(id: string): void {
  $toasts.set($toasts.get().filter((t) => t.id !== id));
}

export const $estados = computed([$progreso, $ajustes], (progreso, ajustes) =>
  calcularTodosLosEstados(pensum, progreso, ajustes.notaMinima)
);

export const $resumenCarrera = computed(
  [$progreso, $estados, $ajustes],
  (progreso, estados, ajustes) => {
    let creditosAprobados = 0;
    let materiasAprobadas = 0;
    let creditosCursando = 0;
    let materiasCursando = 0;
    const entradasPromedio: { nota: number; creditos: number }[] = [];

    for (const m of pensum) {
      const estado = estados[m.codigo];
      const def = obtenerDefinitivaActual(progreso[m.codigo]);
      if (estado === 'aprobada') {
        creditosAprobados += m.creditos;
        materiasAprobadas += 1;
      } else if (estado === 'cursando') {
        creditosCursando += m.creditos;
        materiasCursando += 1;
      }
      if (def !== null) {
        entradasPromedio.push({ nota: def, creditos: m.creditos });
      }
    }

    const porcentajeAvance = redondear1Decimal(
      (creditosAprobados / TOTAL_CREDITOS) * 100
    );
    const promedioGeneral = calcularPromedio(entradasPromedio, ajustes.tipoPromedio);

    return {
      creditosAprobados,
      totalCreditos: TOTAL_CREDITOS,
      materiasAprobadas,
      totalMaterias: TOTAL_MATERIAS,
      creditosCursando,
      materiasCursando,
      porcentajeAvance,
      promedioGeneral,
    };
  }
);

export function periodoActualSugerido(): string {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const semestre = ahora.getMonth() < 6 ? 1 : 2;
  return `${anio}-${semestre}`;
}

function crearIntentoNuevo(periodo?: string): Intento {
  const ajustes = $ajustes.get();
  return {
    id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    periodo: periodo ?? periodoActualSugerido(),
    cortes: crearCortesVacios(ajustes.pesosDefecto),
  };
}

function aplicarCambioProgreso(
  codigo: string,
  nuevoProgreso: Record<string, ProgresoMateria>
): void {
  const notaMinima = $ajustes.get().notaMinima;
  const estadosAntes = calcularTodosLosEstados(pensum, $progreso.get(), notaMinima);
  $progreso.set(nuevoProgreso);
  const estadosDespues = calcularTodosLosEstados(pensum, nuevoProgreso, notaMinima);

  const recienAprobada =
    estadosAntes[codigo] !== 'aprobada' && estadosDespues[codigo] === 'aprobada';

  if (recienAprobada) {
    $confettiTrigger.set($confettiTrigger.get() + 1);
    const desbloqueadas = detectarNuevosDesbloqueos(estadosAntes, estadosDespues, pensum);
    if (desbloqueadas.length > 0) {
      const codigos = desbloqueadas.map((m) => m.codigo);
      $recienDesbloqueadas.set(codigos);
      const nombres = desbloqueadas.map((m) => m.nombre).join(', ');
      agregarToast(`🔓 Desbloqueaste: ${nombres}`, 'unlock');
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          $recienDesbloqueadas.set(
            $recienDesbloqueadas.get().filter((c) => !codigos.includes(c))
          );
        }, 3800);
      }
    }
  }
}

export function marcarComoCursando(codigo: string): void {
  const actual = { ...$progreso.get() };
  const existente = actual[codigo];
  const intentos = existente?.intentos ? [...existente.intentos] : [];

  // Si no hay intentos, o el último intento ya tiene definitiva (ej. fue perdida y la repite), crear uno nuevo
  const ultimo = intentos[intentos.length - 1];
  const ultimoTieneDef =
    ultimo !== undefined &&
    (ultimo.definitivaDirecta !== undefined ||
      obtenerDefinitivaActual(existente) !== null);

  if (intentos.length === 0 || ultimoTieneDef) {
    intentos.push(crearIntentoNuevo());
  }

  actual[codigo] = {
    codigo,
    estado: 'cursando',
    intentos,
  };
  aplicarCambioProgreso(codigo, actual);
}

export function registrarDefinitivaDirecta(
  codigo: string,
  nota: number,
  periodo?: string
): void {
  const notaLimpia = redondear1Decimal(clampNota(nota));
  const actual = { ...$progreso.get() };
  const existente = actual[codigo];
  const intentos = existente?.intentos ? [...existente.intentos] : [];

  const nuevoIntento: Intento = {
    ...crearIntentoNuevo(periodo),
    definitivaDirecta: notaLimpia,
  };

  // Si el último intento no tenía notas aún (recién creado), reemplazarlo
  const ultimo = intentos[intentos.length - 1];
  if (
    ultimo &&
    ultimo.definitivaDirecta === undefined &&
    ultimo.cortes.every((c) => c.items.length === 0)
  ) {
    intentos[intentos.length - 1] = {
      ...ultimo,
      periodo: periodo ?? ultimo.periodo,
      definitivaDirecta: notaLimpia,
    };
  } else {
    intentos.push(nuevoIntento);
  }

  actual[codigo] = {
    codigo,
    estado: 'cursada',
    intentos,
  };
  aplicarCambioProgreso(codigo, actual);
}

export function actualizarIntentoActual(
  codigo: string,
  intentoActualizado: Intento,
  estado: 'cursando' | 'cursada' = 'cursando'
): void {
  const actual = { ...$progreso.get() };
  const existente = actual[codigo];
  const intentos = existente?.intentos ? [...existente.intentos] : [];

  const idx = intentos.findIndex((i) => i.id === intentoActualizado.id);
  if (idx >= 0) {
    intentos[idx] = intentoActualizado;
  } else {
    intentos.push(intentoActualizado);
  }

  actual[codigo] = {
    codigo,
    estado,
    intentos,
  };
  aplicarCambioProgreso(codigo, actual);
}

export function agregarNuevoIntento(codigo: string, periodo?: string): Intento {
  const actual = { ...$progreso.get() };
  const existente = actual[codigo];
  const intentos = existente?.intentos ? [...existente.intentos] : [];
  const nuevo = crearIntentoNuevo(periodo);
  intentos.push(nuevo);
  actual[codigo] = {
    codigo,
    estado: 'cursando',
    intentos,
  };
  aplicarCambioProgreso(codigo, actual);
  return nuevo;
}

export function eliminarIntento(codigo: string, intentoId: string): void {
  const actual = { ...$progreso.get() };
  const existente = actual[codigo];
  if (!existente) return;
  const intentos = existente.intentos.filter((i) => i.id !== intentoId);
  if (intentos.length === 0) {
    delete actual[codigo];
  } else {
    actual[codigo] = {
      ...existente,
      intentos,
    };
  }
  aplicarCambioProgreso(codigo, actual);
}

export function limpiarProgresoMateria(codigo: string): void {
  const actual = { ...$progreso.get() };
  delete actual[codigo];
  aplicarCambioProgreso(codigo, actual);
}

export function actualizarAjustes(parcial: Partial<Ajustes>): void {
  $ajustes.set({
    ...$ajustes.get(),
    ...parcial,
  });
}

export function agregarPlantillaPersonalizada(
  nombre: string,
  items: PlantillaCorteItem[]
): void {
  const ajustes = $ajustes.get();
  const nueva: PlantillaCorte = {
    id: `tpl-user-${Date.now()}`,
    nombre: nombre.trim(),
    items,
    personalizada: true,
  };
  $ajustes.set({
    ...ajustes,
    plantillas: [...ajustes.plantillas, nueva],
  });
}

export function eliminarPlantillaPersonalizada(id: string): void {
  const ajustes = $ajustes.get();
  $ajustes.set({
    ...ajustes,
    plantillas: ajustes.plantillas.filter((p) => p.id !== id),
  });
}

export function exportarDatos(): ExportPayload {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    ajustes: $ajustes.get(),
    progreso: $progreso.get(),
  };
}

export function importarDatos(data: unknown): { ok: boolean; error?: string } {
  if (!data || typeof data !== 'object') {
    return { ok: false, error: 'El archivo no contiene un objeto JSON válido.' };
  }
  const obj = data as Partial<ExportPayload>;
  if (typeof obj.schemaVersion !== 'number') {
    return { ok: false, error: 'Falta el campo schemaVersion en el archivo.' };
  }
  if (!obj.progreso || typeof obj.progreso !== 'object' || Array.isArray(obj.progreso)) {
    return { ok: false, error: 'El campo progreso no tiene un formato válido.' };
  }

  if (obj.ajustes && typeof obj.ajustes === 'object') {
    $ajustes.set({
      ...AJUSTES_DEFECTO,
      ...obj.ajustes,
      plantillas:
        Array.isArray(obj.ajustes.plantillas) && obj.ajustes.plantillas.length > 0
          ? obj.ajustes.plantillas
          : PLANTILLAS_DEFECTO,
    });
  }
  $progreso.set(obj.progreso);
  agregarToast('Datos importados correctamente.', 'success');
  return { ok: true };
}

export function restaurarNotasRegistro(): void {
  $progreso.set(crearProgresoInicial());
  agregarToast('Se restauraron tus 36 notas del registro académico (Sem. 1–5).', 'success');
}

export function reiniciarTodo(): void {
  $progreso.set({});
  $ajustes.set(AJUSTES_DEFECTO);
  agregarToast('Se reiniciaron todos los datos.', 'info');
}
