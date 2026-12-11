import { crearCortesVacios } from '@/lib/grades';
import type { ProgresoMateria } from '@/lib/types';

interface RegistroNotaInicial {
  codigo: string;
  nota: number;
  periodo: string;
}

export const NOTAS_REGISTRO_ACADEMICO: readonly RegistroNotaInicial[] = [
  // 2024-1 (Semestre 1 — 15 créditos)
  { codigo: 'IS0111', nota: 91, periodo: '2024-1' },
  { codigo: 'GE0105', nota: 100, periodo: '2024-1' },
  { codigo: 'DEL101', nota: 80, periodo: '2024-1' },
  { codigo: 'IS0102', nota: 83, periodo: '2024-1' },
  { codigo: 'GE0106', nota: 83, periodo: '2024-1' },
  { codigo: 'IS0112', nota: 65, periodo: '2024-1' },
  { codigo: 'GE0003A', nota: 66, periodo: '2024-1' },

  // 2024-2 (Semestre 2 — 16 créditos)
  { codigo: 'IS0204', nota: 64, periodo: '2024-2' },
  { codigo: 'IS0201', nota: 87, periodo: '2024-2' },
  { codigo: 'GE0102C', nota: 90, periodo: '2024-2' },
  { codigo: 'IS0209', nota: 67, periodo: '2024-2' },
  { codigo: 'IS0207', nota: 68, periodo: '2024-2' },
  { codigo: 'IS0208', nota: 64, periodo: '2024-2' },

  // 2025-1 (Semestre 3 — 20 créditos)
  { codigo: 'IS0311', nota: 80, periodo: '2025-1' },
  { codigo: 'IS0312', nota: 60, periodo: '2025-1' },
  { codigo: 'GE0005', nota: 65, periodo: '2025-1' },
  { codigo: 'IS0309', nota: 91, periodo: '2025-1' },
  { codigo: 'IS0310', nota: 70, periodo: '2025-1' },
  { codigo: 'IS0203', nota: 80, periodo: '2025-1' },
  { codigo: 'GE0103', nota: 96, periodo: '2025-1' },
  { codigo: 'GE0202C', nota: 84, periodo: '2025-1' },

  // 2025-2 (Semestre 4 — 21 créditos)
  { codigo: 'IS0410', nota: 80, periodo: '2025-2' },
  { codigo: 'GE0008', nota: 66, periodo: '2025-2' },
  { codigo: 'IS0302', nota: 69, periodo: '2025-2' },
  { codigo: 'IS0411', nota: 80, periodo: '2025-2' },
  { codigo: 'IS0304', nota: 60, periodo: '2025-2' },
  { codigo: 'GE0203C', nota: 87, periodo: '2025-2' },
  { codigo: 'IS0412', nota: 79, periodo: '2025-2' },
  { codigo: 'IS0404', nota: 66, periodo: '2025-2' },

  // 2026-1 (Semestre 5 — 18 créditos)
  { codigo: 'IS0509', nota: 76, periodo: '2026-1' },
  { codigo: 'IS0403', nota: 72, periodo: '2026-1' },
  { codigo: 'IS0606', nota: 92, periodo: '2026-1' },
  { codigo: 'GE0303C', nota: 96, periodo: '2026-1' },
  { codigo: 'IS0504', nota: 72, periodo: '2026-1' },
  { codigo: 'IS0602', nota: 69, periodo: '2026-1' },
  { codigo: 'IS0704', nota: 80, periodo: '2026-1' },
] as const;

export const MATERIAS_CURSANDO_ACTUALES: readonly string[] = [
  'IS0610', // Análisis Numérico
  'IS0611', // Arquitectura de Hardware
  'IS0405', // Desarrollo Formal de Software
  'IS0701', // Formulación de Proyectos
  'IS0613', // Fundamentos de Redes
  'IS0604', // Ingeniería de Procesos
  'GE0403C', // Inglés IV
  'IS0612', // Electiva Institucional II
] as const;

export function crearProgresoInicial(): Record<string, ProgresoMateria> {
  const mapa: Record<string, ProgresoMateria> = {};
  for (const item of NOTAS_REGISTRO_ACADEMICO) {
    mapa[item.codigo] = {
      codigo: item.codigo,
      estado: 'cursada',
      intentos: [
        {
          id: `init-${item.codigo}-${item.periodo}`,
          periodo: item.periodo,
          cortes: crearCortesVacios([30, 30, 40]),
          definitivaDirecta: item.nota,
        },
      ],
    };
  }
  for (const codigo of MATERIAS_CURSANDO_ACTUALES) {
    mapa[codigo] = {
      codigo,
      estado: 'cursando',
      intentos: [
        {
          id: `init-${codigo}-2026-2`,
          periodo: '2026-2',
          cortes: crearCortesVacios([30, 30, 40]),
        },
      ],
    };
  }
  return mapa;
}
