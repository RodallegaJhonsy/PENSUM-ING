import type { Corte, Intento, Item, TipoPromedio } from '@/lib/types';

export const ESCALA_MIN = 0;
export const ESCALA_MAX = 100;
export const EPSILON = 1e-6;

export function redondear1Decimal(valor: number): number {
  if (!Number.isFinite(valor)) return valor;
  return Math.round((valor + Number.EPSILON) * 10) / 10;
}

export function truncar2Decimales(valor: number): number {
  if (!Number.isFinite(valor)) return valor;
  return Math.floor((valor + 1e-9) * 100) / 100;
}

export function formatearNota(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) {
    return '—';
  }
  return redondear1Decimal(valor).toFixed(1);
}

export function formatearPromedio(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) {
    return '—';
  }
  return truncar2Decimales(valor).toFixed(2);
}

export function clampNota(valor: number): number {
  return Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, valor));
}

export function validarPesosCortes(cortes: readonly [Corte, Corte, Corte]): {
  valido: boolean;
  suma: number;
} {
  const suma = redondear1Decimal(
    cortes.reduce((acc, c) => acc + (Number.isFinite(c.peso) ? c.peso : 0), 0)
  );
  return {
    valido: Math.abs(suma - 100) <= 0.05,
    suma,
  };
}

export function validarPorcentajesCorte(corte: Corte): {
  valido: boolean;
  suma: number;
  vacio: boolean;
} {
  if (corte.items.length === 0) {
    return { valido: true, suma: 0, vacio: true };
  }
  const suma = redondear1Decimal(
    corte.items.reduce(
      (acc, item) => acc + (Number.isFinite(item.porcentaje) ? item.porcentaje : 0),
      0
    )
  );
  return {
    valido: Math.abs(suma - 100) <= 0.05,
    suma,
    vacio: false,
  };
}

export interface ResumenCorte {
  index: number;
  peso: number;
  /** Nota ponderada actual basada en los ítems ya evaluados del corte (0-100), o null si nada evaluado */
  notaActual: number | null;
  /** Puntos asegurados dentro del corte (0-100) */
  aportadoAlCorte: number;
  /** Puntos asegurados sobre la nota definitiva de la materia */
  aportadoADefinitiva: number;
  /** % del corte que ya tiene nota (0-100) */
  porcentajeEvaluado: number;
  /** % del corte que sigue pendiente (0-100) */
  porcentajePendiente: number;
  /** Peso efectivo ya evaluado sobre la materia (0-1) */
  pesoEvaluadoEfectivo: number;
  /** Peso efectivo pendiente sobre la materia (0-1) */
  pesoRestanteEfectivo: number;
  validoPorcentajes: boolean;
  sumaPorcentajes: number;
}

export function calcularResumenCorte(
  corte: Corte,
  index: number,
  simulacion?: Record<string, number>
): ResumenCorte {
  const pesoFrac = Math.max(0, corte.peso) / 100;

  if (corte.items.length === 0) {
    const simKey = `corte-${index}`;
    const notaSim = simulacion?.[simKey];
    if (notaSim !== undefined && Number.isFinite(notaSim)) {
      const nota = clampNota(notaSim);
      return {
        index,
        peso: corte.peso,
        notaActual: nota,
        aportadoAlCorte: nota,
        aportadoADefinitiva: nota * pesoFrac,
        porcentajeEvaluado: 100,
        porcentajePendiente: 0,
        pesoEvaluadoEfectivo: pesoFrac,
        pesoRestanteEfectivo: 0,
        validoPorcentajes: true,
        sumaPorcentajes: 100,
      };
    }

    return {
      index,
      peso: corte.peso,
      notaActual: null,
      aportadoAlCorte: 0,
      aportadoADefinitiva: 0,
      porcentajeEvaluado: 0,
      porcentajePendiente: 100,
      pesoEvaluadoEfectivo: 0,
      pesoRestanteEfectivo: pesoFrac,
      validoPorcentajes: true,
      sumaPorcentajes: 0,
    };
  }

  let sumaPorcentajes = 0;
  let pctEvaluado = 0;
  let pctPendienteItems = 0;
  let sumaPonderada = 0;

  for (const item of corte.items) {
    const pct = Math.max(0, item.porcentaje);
    sumaPorcentajes += pct;
    const notaEfectiva =
      item.nota !== null
        ? item.nota
        : simulacion?.[item.id] !== undefined
          ? clampNota(simulacion[item.id]!)
          : null;

    if (notaEfectiva !== null && Number.isFinite(notaEfectiva)) {
      pctEvaluado += pct;
      sumaPonderada += notaEfectiva * pct;
    } else {
      pctPendienteItems += pct;
    }
  }

  const pctSinAsignar = Math.max(0, 100 - sumaPorcentajes);
  const pctPendienteTotal = pctPendienteItems + pctSinAsignar;
  const aportadoAlCorte = sumaPonderada / 100;
  const notaActual = pctEvaluado > 0 ? sumaPonderada / pctEvaluado : null;
  const aportadoADefinitiva = aportadoAlCorte * pesoFrac;
  const pesoEvaluadoEfectivo = (pctEvaluado / 100) * pesoFrac;
  const pesoRestanteEfectivo = (pctPendienteTotal / 100) * pesoFrac;

  return {
    index,
    peso: corte.peso,
    notaActual,
    aportadoAlCorte,
    aportadoADefinitiva,
    porcentajeEvaluado: redondear1Decimal(pctEvaluado),
    porcentajePendiente: redondear1Decimal(pctPendienteTotal),
    pesoEvaluadoEfectivo,
    pesoRestanteEfectivo,
    validoPorcentajes: Math.abs(sumaPorcentajes - 100) <= 0.05,
    sumaPorcentajes: redondear1Decimal(sumaPorcentajes),
  };
}

export type EstadoMeta = 'alcanzada' | 'posible' | 'imposible';

export interface EscenarioNota {
  notaEnRestante: number;
  definitiva: number;
}

export interface ItemPendienteDesglose {
  id: string;
  corteIndex: number;
  nombre: string;
  porcentajeEnCorte: number;
  /** Peso efectivo sobre el total de la materia (en %, 0-100) */
  pesoEfectivoPct: number;
  notaNecesaria: number;
}

export interface ResultadoCalculo {
  cortes: [ResumenCorte, ResumenCorte, ResumenCorte];
  acumulado: number;
  porcentajeEvaluado: number;
  porcentajeRestante: number;
  pesoEvaluado: number;
  pesoRestante: number;
  /** Nota definitiva si el 100% está evaluado o hay definitiva directa; de lo contrario null */
  definitiva: number | null;
  /** Nota promedio parcial de lo ya evaluado (0-100) */
  promedioParcial: number | null;
  meta: number;
  /** Promedio necesario en todo lo que falta. <= 0 si ya pasó, > 100 si no alcanza */
  necesito: number;
  estadoMeta: EstadoMeta;
  maximaPosible: number;
  escenarios: EscenarioNota[];
  desglosePendientes: ItemPendienteDesglose[];
  pesosValidos: boolean;
  esDefinitivaDirecta: boolean;
}

export function calcularNotas(
  cortes: readonly [Corte, Corte, Corte],
  meta = 60,
  opciones?: {
    definitivaDirecta?: number;
    simulacion?: Record<string, number>;
  }
): ResultadoCalculo {
  const { definitivaDirecta, simulacion } = opciones ?? {};
  const validacionPesos = validarPesosCortes(cortes);

  const resumenes: [ResumenCorte, ResumenCorte, ResumenCorte] = [
    calcularResumenCorte(cortes[0], 0, simulacion),
    calcularResumenCorte(cortes[1], 1, simulacion),
    calcularResumenCorte(cortes[2], 2, simulacion),
  ];

  if (definitivaDirecta !== undefined && Number.isFinite(definitivaDirecta)) {
    const def = redondear1Decimal(clampNota(definitivaDirecta));
    const alcanzada = def >= meta - EPSILON;
    return {
      cortes: resumenes,
      acumulado: def,
      porcentajeEvaluado: 100,
      porcentajeRestante: 0,
      pesoEvaluado: 1,
      pesoRestante: 0,
      definitiva: def,
      promedioParcial: def,
      meta,
      necesito: alcanzada ? 0 : Infinity,
      estadoMeta: alcanzada ? 'alcanzada' : 'imposible',
      maximaPosible: def,
      escenarios: [40, 60, 80, 100].map((n) => ({
        notaEnRestante: n,
        definitiva: def,
      })),
      desglosePendientes: [],
      pesosValidos: true,
      esDefinitivaDirecta: true,
    };
  }

  const acumulado = resumenes.reduce((acc, c) => acc + c.aportadoADefinitiva, 0);
  const pesoEvaluado = resumenes.reduce((acc, c) => acc + c.pesoEvaluadoEfectivo, 0);
  const pesoRestante = resumenes.reduce((acc, c) => acc + c.pesoRestanteEfectivo, 0);

  const porcentajeEvaluado = redondear1Decimal(pesoEvaluado * 100);
  const porcentajeRestante = redondear1Decimal(pesoRestante * 100);
  const completa = pesoRestante <= EPSILON && pesoEvaluado >= 1 - EPSILON;
  const definitiva = completa ? redondear1Decimal(acumulado) : null;
  const promedioParcial = pesoEvaluado > EPSILON ? acumulado / pesoEvaluado : null;
  const maximaPosible = Math.min(100, acumulado + pesoRestante * 100);

  let necesito: number;
  let estadoMeta: EstadoMeta;

  if (pesoRestante <= EPSILON) {
    if (acumulado >= meta - EPSILON) {
      necesito = 0;
      estadoMeta = 'alcanzada';
    } else {
      necesito = Infinity;
      estadoMeta = 'imposible';
    }
  } else {
    const raw = (meta - acumulado) / pesoRestante;
    if (raw <= EPSILON) {
      necesito = Math.min(0, raw);
      estadoMeta = 'alcanzada';
    } else if (raw > 100 + EPSILON) {
      necesito = raw;
      estadoMeta = 'imposible';
    } else {
      necesito = raw;
      estadoMeta = 'posible';
    }
  }

  const escenarios: EscenarioNota[] = [40, 60, 80, 100].map((notaEnRestante) => ({
    notaEnRestante,
    definitiva: redondear1Decimal(
      Math.min(100, Math.max(0, acumulado + pesoRestante * notaEnRestante))
    ),
  }));

  const desglosePendientes: ItemPendienteDesglose[] = [];
  cortes.forEach((corte, corteIndex) => {
    const pesoFrac = Math.max(0, corte.peso) / 100;
    if (corte.items.length === 0) {
      const simKey = `corte-${corteIndex}`;
      if (simulacion?.[simKey] === undefined) {
        desglosePendientes.push({
          id: simKey,
          corteIndex,
          nombre: `Corte ${corteIndex + 1} completo`,
          porcentajeEnCorte: 100,
          pesoEfectivoPct: redondear1Decimal(corte.peso),
          notaNecesaria: Math.max(0, necesito),
        });
      }
      return;
    }

    let sumaPct = 0;
    for (const item of corte.items) {
      sumaPct += Math.max(0, item.porcentaje);
      if (item.nota === null && simulacion?.[item.id] === undefined) {
        desglosePendientes.push({
          id: item.id,
          corteIndex,
          nombre: item.nombre || 'Evaluación pendiente',
          porcentajeEnCorte: item.porcentaje,
          pesoEfectivoPct: redondear1Decimal(item.porcentaje * pesoFrac),
          notaNecesaria: Math.max(0, necesito),
        });
      }
    }

    if (sumaPct < 100 - 0.05) {
      const faltante = redondear1Decimal(100 - sumaPct);
      desglosePendientes.push({
        id: `corte-${corteIndex}-restante`,
        corteIndex,
        nombre: `Sin asignar en Corte ${corteIndex + 1}`,
        porcentajeEnCorte: faltante,
        pesoEfectivoPct: redondear1Decimal(faltante * pesoFrac),
        notaNecesaria: Math.max(0, necesito),
      });
    }
  });

  return {
    cortes: resumenes,
    acumulado,
    porcentajeEvaluado,
    porcentajeRestante,
    pesoEvaluado,
    pesoRestante,
    definitiva,
    promedioParcial,
    meta,
    necesito,
    estadoMeta,
    maximaPosible,
    escenarios,
    desglosePendientes,
    pesosValidos: validacionPesos.valido,
    esDefinitivaDirecta: false,
  };
}

export function obtenerDefinitivaIntento(intento: Intento): number | null {
  if (intento.definitivaDirecta !== undefined && Number.isFinite(intento.definitivaDirecta)) {
    return redondear1Decimal(clampNota(intento.definitivaDirecta));
  }
  const resultado = calcularNotas(intento.cortes);
  return resultado.definitiva;
}

export function calcularPromedioPonderado(
  entradas: readonly { nota: number; creditos: number }[]
): number | null {
  let sumaPonderada = 0;
  let totalCreditos = 0;
  for (const entrada of entradas) {
    if (Number.isFinite(entrada.nota) && entrada.creditos > 0) {
      sumaPonderada += entrada.nota * entrada.creditos;
      totalCreditos += entrada.creditos;
    }
  }
  if (totalCreditos === 0) return null;
  return redondear1Decimal(sumaPonderada / totalCreditos);
}

/**
 * Calcula promedio simple (estilo Academusoft, truncado a 2 decimales)
 * o ponderado por créditos (truncado a 2 decimales).
 */
export function calcularPromedio(
  entradas: readonly { nota: number; creditos: number }[],
  tipo: TipoPromedio = 'simple'
): number | null {
  if (tipo === 'ponderado') {
    let sumaPonderada = 0;
    let totalCreditos = 0;
    for (const entrada of entradas) {
      if (Number.isFinite(entrada.nota) && entrada.creditos > 0) {
        sumaPonderada += entrada.nota * entrada.creditos;
        totalCreditos += entrada.creditos;
      }
    }
    if (totalCreditos === 0) return null;
    return truncar2Decimales(sumaPonderada / totalCreditos);
  }

  let suma = 0;
  let cantidad = 0;
  for (const entrada of entradas) {
    if (Number.isFinite(entrada.nota)) {
      suma += entrada.nota;
      cantidad += 1;
    }
  }
  if (cantidad === 0) return null;
  return truncar2Decimales(suma / cantidad);
}

/**
 * Calcula qué promedio se necesita en los créditos del semestre actual
 * para que el promedio acumulado llegue a `metaAcumulado`.
 */
export function calcularPromedioNecesarioSemestre(
  promedioActual: number | null,
  creditosActuales: number,
  creditosSemestre: number,
  metaAcumulado: number
): number | null {
  if (creditosSemestre <= 0) return null;
  if (promedioActual === null || creditosActuales <= 0) {
    return redondear1Decimal(metaAcumulado);
  }
  const puntosActuales = promedioActual * creditosActuales;
  const puntosObjetivo = metaAcumulado * (creditosActuales + creditosSemestre);
  const necesario = (puntosObjetivo - puntosActuales) / creditosSemestre;
  return redondear1Decimal(necesario);
}

export type NivelNota = 'baja' | 'media' | 'alta';

export function clasificarNota(nota: number, notaMinima = 60): NivelNota {
  if (nota < notaMinima - EPSILON) return 'baja';
  const umbralAlta = notaMinima + (100 - notaMinima) * 0.5;
  if (nota >= umbralAlta - EPSILON) return 'alta';
  return 'media';
}

export function crearCortesVacios(
  pesos: readonly [number, number, number] = [30, 30, 40]
): [Corte, Corte, Corte] {
  return [
    { peso: pesos[0], items: [] },
    { peso: pesos[1], items: [] },
    { peso: pesos[2], items: [] },
  ];
}

export function crearItem(
  nombre: string,
  porcentaje: number,
  nota: number | null = null,
  id?: string
): Item {
  return {
    id: id ?? `item-${Math.random().toString(36).slice(2, 10)}`,
    nombre,
    porcentaje,
    nota,
  };
}
