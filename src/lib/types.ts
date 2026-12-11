export type TipoRequisito = 'R' | 'C' | 'N';

export interface RequisitoDetallado {
  codigo: string;
  tipo: TipoRequisito;
  /** Nota mínima requerida si tipo === 'N' */
  notaMinima?: number;
}

export interface Materia {
  readonly codigo: string;
  readonly nombre: string;
  readonly creditos: number;
  readonly semestre: number;
  readonly requisitos: readonly string[];
  /** Preparado para futuros requisitos tipo C (correquisito) y N (nota mínima) */
  readonly requisitosDetallados?: readonly RequisitoDetallado[];
}

export interface Item {
  id: string;
  nombre: string;
  /** Porcentaje dentro del corte (0 a 100) */
  porcentaje: number;
  /** Nota de 0 a 100, o null si está pendiente */
  nota: number | null;
}

export interface Corte {
  /** Peso del corte en la materia (0 a 100), p.ej. 30 */
  peso: number;
  items: Item[];
}

export interface Intento {
  id: string;
  /** Ej. "2026-1" */
  periodo: string;
  cortes: [Corte, Corte, Corte];
  /** Si solo se registró la definitiva directa sin detalle de cortes */
  definitivaDirecta?: number;
}

export type EstadoGuardado = 'cursando' | 'cursada' | null;

export interface ProgresoMateria {
  codigo: string;
  /** aprobada/perdida/disponible/bloqueada se DERIVAN */
  estado: EstadoGuardado;
  intentos: Intento[];
}

export type EstadoDerivado =
  | 'aprobada'
  | 'cursando'
  | 'disponible'
  | 'bloqueada'
  | 'perdida';

export interface PlantillaCorteItem {
  nombre: string;
  porcentaje: number;
}

export interface PlantillaCorte {
  id: string;
  nombre: string;
  items: PlantillaCorteItem[];
  personalizada?: boolean;
}

export type Tema = 'dark' | 'light' | 'system';
export type TipoPromedio = 'simple' | 'ponderado';

export interface Ajustes {
  notaMinima: number;
  pesosDefecto: [number, number, number];
  tema: Tema;
  tipoPromedio: TipoPromedio;
  plantillas: PlantillaCorte[];
}

export interface ExportPayload {
  schemaVersion: number;
  exportedAt: string;
  ajustes: Ajustes;
  progreso: Record<string, ProgresoMateria>;
}
