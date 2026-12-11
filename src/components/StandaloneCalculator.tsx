import { useStore } from '@nanostores/react';
import { Calculator, Sparkles } from 'lucide-react';
import { useState } from 'react';
import GradeCalculator from '@/components/GradeCalculator';
import { crearCortesVacios, crearItem } from '@/lib/grades';
import type { Corte } from '@/lib/types';
import { $ajustes } from '@/stores/progress';

function crearEjemploInicial(pesos: readonly [number, number, number]): [Corte, Corte, Corte] {
  return [
    {
      peso: pesos[0],
      items: [
        crearItem('Quiz', 20, 75),
        crearItem('Taller', 30, 80),
        crearItem('Parcial', 50, 68),
      ],
    },
    {
      peso: pesos[1],
      items: [
        crearItem('Taller', 40, 70),
        crearItem('Parcial', 60, null),
      ],
    },
    {
      peso: pesos[2],
      items: [],
    },
  ];
}

export default function StandaloneCalculator() {
  const ajustes = useStore($ajustes);
  const [cortes, setCortes] = useState<[Corte, Corte, Corte]>(() =>
    crearCortesVacios(ajustes.pesosDefecto)
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300">
            <Calculator className="h-3.5 w-3.5" />
            Simulación libre (sin guardar en el pensum)
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Calculadora de Notas
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Prueba escenarios, calcula cuánto necesitas en lo que falta y simula cada evaluación con el modo "qué pasa si".
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCortes(crearEjemploInicial(ajustes.pesosDefecto))}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121826] hover:bg-slate-50 dark:hover:bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5 text-cyan-500 dark:text-cyan-400" />
          Cargar ejemplo rápido
        </button>
      </div>

      <GradeCalculator
        cortes={cortes}
        onChangeCortes={setCortes}
        standalone
        onResetStandalone={() => setCortes(crearCortesVacios(ajustes.pesosDefecto))}
      />
    </div>
  );
}
