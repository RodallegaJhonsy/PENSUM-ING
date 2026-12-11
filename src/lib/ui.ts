import { clasificarNota } from '@/lib/grades';
import type { EstadoDerivado } from '@/lib/types';

export interface EstiloEstado {
  label: string;
  badgeClass: string;
  cardBorderClass: string;
  iconColorClass: string;
  dotClass: string;
}

export const ESTILOS_ESTADO: Record<EstadoDerivado, EstiloEstado> = {
  aprobada: {
    label: 'Aprobada',
    badgeClass:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    cardBorderClass:
      'border-emerald-500/30 dark:border-emerald-400/25 hover:border-emerald-500/55',
    iconColorClass: 'text-emerald-600 dark:text-emerald-400',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
  },
  cursando: {
    label: 'Cursando',
    badgeClass:
      'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    cardBorderClass:
      'border-indigo-500/50 dark:border-indigo-400/45 card-cursando',
    iconColorClass: 'text-indigo-600 dark:text-indigo-400',
    dotClass: 'bg-indigo-500 dark:bg-indigo-400',
  },
  disponible: {
    label: 'Disponible',
    badgeClass:
      'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/25',
    cardBorderClass:
      'border-cyan-500/30 dark:border-cyan-400/25 hover:border-cyan-500/55',
    iconColorClass: 'text-cyan-600 dark:text-cyan-400',
    dotClass: 'bg-cyan-500 dark:bg-cyan-400',
  },
  bloqueada: {
    label: 'Bloqueada',
    badgeClass:
      'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    cardBorderClass:
      'border-slate-200 dark:border-white/[0.06] opacity-65 hover:opacity-90',
    iconColorClass: 'text-slate-500 dark:text-slate-500',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
  },
  perdida: {
    label: 'Perdida',
    badgeClass:
      'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    cardBorderClass:
      'border-rose-500/40 dark:border-rose-400/35 hover:border-rose-500/65',
    iconColorClass: 'text-rose-600 dark:text-rose-400',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
  },
};

export function claseColorNota(nota: number | null, notaMinima = 60): string {
  if (nota === null) return 'text-slate-400 dark:text-slate-500';
  const nivel = clasificarNota(nota, notaMinima);
  if (nivel === 'baja') return 'text-rose-600 dark:text-rose-400';
  if (nivel === 'media') return 'text-amber-600 dark:text-amber-400';
  return 'text-emerald-600 dark:text-emerald-400';
}

export function claseBadgeNota(nota: number | null, notaMinima = 60): string {
  if (nota === null) {
    return 'bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10';
  }
  const nivel = clasificarNota(nota, notaMinima);
  if (nivel === 'baja') {
    return 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';
  }
  if (nivel === 'media') {
    return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25';
  }
  return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
}
