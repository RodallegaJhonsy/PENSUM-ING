import { useStore } from '@nanostores/react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import AnimatedNumber from '@/components/AnimatedNumber';
import {
  calcularNotas,
  clampNota,
  crearItem,
  formatearNota,
  redondear1Decimal,
  validarPesosCortes,
} from '@/lib/grades';
import type { Corte, Item, PlantillaCorte } from '@/lib/types';
import { claseBadgeNota, claseColorNota } from '@/lib/ui';
import {
  $ajustes,
  agregarPlantillaPersonalizada,
  agregarToast,
  eliminarPlantillaPersonalizada,
} from '@/stores/progress';

interface GradeCalculatorProps {
  cortes: [Corte, Corte, Corte];
  onChangeCortes: (next: [Corte, Corte, Corte]) => void;
  /** Si true, muestra el layout amplio de dos columnas (para /calculadora) */
  standalone?: boolean;
  onResetStandalone?: () => void;
}

export default function GradeCalculator({
  cortes,
  onChangeCortes,
  standalone = false,
  onResetStandalone,
}: GradeCalculatorProps) {
  const ajustes = useStore($ajustes);
  const [meta, setMeta] = useState<number>(ajustes.notaMinima);
  const [metaInput, setMetaInput] = useState<string>(String(ajustes.notaMinima));
  const [whatIfOpen, setWhatIfOpen] = useState(false);
  const [simulacion, setSimulacion] = useState<Record<string, number>>({});
  const [editandoPesos, setEditandoPesos] = useState(false);
  const [guardandoPlantillaCorte, setGuardandoPlantillaCorte] = useState<number | null>(
    null
  );
  const [nombrePlantilla, setNombrePlantilla] = useState('');

  const resultadoReal = useMemo(
    () => calcularNotas(cortes, meta),
    [cortes, meta]
  );

  const haySimulacion = whatIfOpen && Object.keys(simulacion).length > 0;

  const resultado = useMemo(
    () =>
      haySimulacion
        ? calcularNotas(cortes, meta, { simulacion })
        : resultadoReal,
    [cortes, meta, simulacion, haySimulacion, resultadoReal]
  );

  const validacionPesos = validarPesosCortes(cortes);

  const actualizarCorte = (idx: number, updater: (c: Corte) => Corte) => {
    const next: [Corte, Corte, Corte] = [
      idx === 0 ? updater(cortes[0]) : cortes[0],
      idx === 1 ? updater(cortes[1]) : cortes[1],
      idx === 2 ? updater(cortes[2]) : cortes[2],
    ];
    onChangeCortes(next);
  };

  const agregarItem = (corteIdx: number) => {
    actualizarCorte(corteIdx, (c) => {
      const usado = c.items.reduce((acc, it) => acc + it.porcentaje, 0);
      const sugerido = Math.max(0, Math.min(100, redondear1Decimal(100 - usado)));
      const nuevo = crearItem(
        c.items.length === 0 ? 'Parcial' : `Evaluación ${c.items.length + 1}`,
        sugerido || 20,
        null
      );
      return { ...c, items: [...c.items, nuevo] };
    });
  };

  const actualizarItem = (
    corteIdx: number,
    itemId: string,
    parcial: Partial<Item>
  ) => {
    actualizarCorte(corteIdx, (c) => ({
      ...c,
      items: c.items.map((it) => (it.id === itemId ? { ...it, ...parcial } : it)),
    }));
  };

  const eliminarItem = (corteIdx: number, itemId: string) => {
    actualizarCorte(corteIdx, (c) => ({
      ...c,
      items: c.items.filter((it) => it.id !== itemId),
    }));
    setSimulacion((prev) => {
      if (!(itemId in prev)) return prev;
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
  };

  const aplicarPlantilla = (corteIdx: number, plantilla: PlantillaCorte) => {
    actualizarCorte(corteIdx, (c) => ({
      ...c,
      items: plantilla.items.map((tpl) => crearItem(tpl.nombre, tpl.porcentaje, null)),
    }));
  };

  const guardarPlantillaDesdeCorte = (corteIdx: number) => {
    const corte = cortes[corteIdx];
    if (!corte || corte.items.length === 0) return;
    const nombre = nombrePlantilla.trim();
    if (!nombre) return;
    agregarPlantillaPersonalizada(
      nombre,
      corte.items.map((it) => ({ nombre: it.nombre || 'Ítem', porcentaje: it.porcentaje }))
    );
    setNombrePlantilla('');
    setGuardandoPlantillaCorte(null);
    agregarToast(`Plantilla "${nombre}" guardada.`, 'success');
  };

  const confirmarSimulacion = () => {
    const next: [Corte, Corte, Corte] = cortes.map((c, idx) => {
      if (c.items.length === 0) {
        const sim = simulacion[`corte-${idx}`];
        if (sim !== undefined) {
          return {
            ...c,
            items: [crearItem(`Nota Corte ${idx + 1}`, 100, redondear1Decimal(sim))],
          };
        }
        return c;
      }
      return {
        ...c,
        items: c.items.map((it) =>
          it.nota === null && simulacion[it.id] !== undefined
            ? { ...it, nota: redondear1Decimal(simulacion[it.id]!) }
            : it
        ),
      };
    }) as [Corte, Corte, Corte];

    onChangeCortes(next);
    setSimulacion({});
    setWhatIfOpen(false);
    agregarToast('Notas simuladas aplicadas.', 'success');
  };

  const chipsMeta = Array.from(
    new Set([ajustes.notaMinima, 70, 80, 90].filter((n) => n > 0 && n <= 100))
  ).sort((a, b) => a - b);

  const pendientesReales = resultadoReal.desglosePendientes;

  return (
    <div
      className={
        standalone
          ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
          : 'space-y-5'
      }
    >
      {/* Columna de Cortes */}
      <div className={standalone ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cortes y evaluaciones
            </h3>
            {!validacionPesos.valido && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-300">
                <AlertCircle className="h-3 w-3" />
                Pesos suman {validacionPesos.suma}% (deben ser 100%)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditandoPesos((v) => !v)}
              className="rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              {editandoPesos ? 'Ocultar pesos' : 'Editar pesos'}
            </button>
            {standalone && onResetStandalone && (
              <button
                type="button"
                onClick={() => {
                  onResetStandalone();
                  setSimulacion({});
                  setWhatIfOpen(false);
                }}
                className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}
          </div>
        </div>

        {editandoPesos && (
          <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/5 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                Pesos de los cortes para esta materia
              </span>
              <span
                className={`font-mono tabular-nums ${
                  validacionPesos.valido
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                Total: {validacionPesos.suma}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx}>
                  <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    Corte {idx + 1} (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={cortes[idx]!.peso}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                      actualizarCorte(idx, (c) => ({ ...c, peso: val }));
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] px-2.5 py-1.5 font-mono text-sm tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {cortes.map((corte, idx) => {
          const resCorte = resultado.cortes[idx]!;
          const pctInvalido = corte.items.length > 0 && !resCorte.validoPorcentajes;

          return (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#121826] p-4 space-y-3"
            >
              {/* Cabecera del corte */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-500/15 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-300">
                    {idx + 1}
                  </span>
                  <h4 className="text-sm font-semibold">
                    Corte {idx + 1}{' '}
                    <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                      ({corte.peso}%)
                    </span>
                  </h4>
                  {pctInvalido && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      <AlertCircle className="h-3 w-3" />
                      Suma {resCorte.sumaPorcentajes}% ≠ 100%
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {resCorte.porcentajeEvaluado}% eval.
                  </span>
                  <span
                    className={`rounded-lg border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${claseBadgeNota(
                      resCorte.notaActual,
                      ajustes.notaMinima
                    )}`}
                  >
                    {formatearNota(resCorte.notaActual)}
                  </span>
                </div>
              </div>

              {/* Plantillas rápidas cuando está vacío o mediante selector */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                  Plantillas:
                </span>
                {ajustes.plantillas.map((tpl) => (
                  <div key={tpl.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => aplicarPlantilla(idx, tpl)}
                      className="rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] hover:border-indigo-400/50 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 transition-colors"
                    >
                      {tpl.nombre}
                    </button>
                    {tpl.personalizada && (
                      <button
                        type="button"
                        onClick={() => eliminarPlantillaPersonalizada(tpl.id)}
                        aria-label={`Eliminar plantilla ${tpl.nombre}`}
                        className="ml-0.5 rounded p-0.5 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Lista de ítems */}
              {corte.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/10 py-4 px-3 text-center">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    Corte pendiente (sin evaluaciones registradas). Elige una plantilla arriba o agrega ítems.
                  </p>
                  <button
                    type="button"
                    onClick={() => agregarItem(idx)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/12 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 px-3 py-1.5 text-xs font-semibold transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar evaluación
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-12 gap-2 px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span className="col-span-5">Evaluación</span>
                    <span className="col-span-3 text-center">% del corte</span>
                    <span className="col-span-3 text-center">Nota (0–100)</span>
                    <span className="col-span-1" />
                  </div>

                  {corte.items.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={item.nombre}
                        onChange={(e) =>
                          actualizarItem(idx, item.id, { nombre: e.target.value })
                        }
                        placeholder="Ej. Parcial"
                        aria-label="Nombre de evaluación"
                        className="col-span-5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <div className="col-span-3 relative">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={item.porcentaje}
                          onChange={(e) => {
                            const val = Math.max(
                              0,
                              Math.min(100, Number(e.target.value) || 0)
                            );
                            actualizarItem(idx, item.id, { porcentaje: val });
                          }}
                          aria-label={`Porcentaje de ${item.nombre}`}
                          className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] pl-2.5 pr-6 py-1.5 font-mono text-xs text-right tabular-nums"
                        />
                        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                          %
                        </span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.1}
                        placeholder="Pend."
                        value={item.nota === null ? '' : item.nota}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '') {
                            actualizarItem(idx, item.id, { nota: null });
                          } else {
                            const num = Number(raw);
                            if (Number.isFinite(num)) {
                              actualizarItem(idx, item.id, {
                                nota: redondear1Decimal(clampNota(num)),
                              });
                            }
                          }
                        }}
                        aria-label={`Nota de ${item.nombre}`}
                        className={`col-span-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] px-2.5 py-1.5 font-mono text-xs text-right tabular-nums ${
                          item.nota !== null
                            ? claseColorNota(item.nota, ajustes.notaMinima)
                            : ''
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => eliminarItem(idx, item.id)}
                        aria-label={`Quitar ${item.nombre}`}
                        className="col-span-1 flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => agregarItem(idx)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Agregar ítem
                    </button>

                    {guardandoPlantillaCorte === idx ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={nombrePlantilla}
                          onChange={(e) => setNombrePlantilla(e.target.value)}
                          placeholder="Nombre plantilla..."
                          className="w-36 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => guardarPlantillaDesdeCorte(idx)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setGuardandoPlantillaCorte(null)}
                          className="text-xs text-slate-400 hover:text-slate-200 px-1"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setGuardandoPlantillaCorte(idx);
                          setNombrePlantilla('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/5 transition-colors"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        Guardar como plantilla
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Panel de Resultados en Vivo */}
      <div className={standalone ? 'lg:col-span-5 lg:sticky lg:top-24 space-y-4' : 'space-y-4'}>
        <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
              Resultados en vivo
            </h3>
            {haySimulacion && (
              <span className="rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                Simulación activa
              </span>
            )}
          </div>

          {/* Métricas principales */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.06] bg-slate-50 dark:bg-[#0B0F19] p-3">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Acumulado
              </span>
              <AnimatedNumber
                value={redondear1Decimal(resultado.acumulado)}
                decimals={1}
                className="text-xl font-bold text-slate-900 dark:text-white"
              />
              <span className="block text-[10px] text-slate-400">de 100 pts</span>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.06] bg-slate-50 dark:bg-[#0B0F19] p-3">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Evaluado
              </span>
              <AnimatedNumber
                value={resultado.porcentajeEvaluado}
                decimals={0}
                suffix="%"
                className="text-xl font-bold text-cyan-600 dark:text-cyan-400"
              />
              <span className="block text-[10px] text-slate-400 font-mono tabular-nums">
                Falta {resultado.porcentajeRestante}%
              </span>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.06] bg-slate-50 dark:bg-[#0B0F19] p-3">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {resultado.definitiva !== null ? 'Definitiva' : 'Máxima'}
              </span>
              <AnimatedNumber
                value={redondear1Decimal(
                  resultado.definitiva ?? resultado.maximaPosible
                )}
                decimals={1}
                className={`text-xl font-bold ${claseColorNota(
                  resultado.definitiva ?? resultado.maximaPosible,
                  ajustes.notaMinima
                )}`}
              />
              <span className="block text-[10px] text-slate-400">
                {resultado.definitiva !== null ? '100% evaluado' : 'si sacas 100'}
              </span>
            </div>
          </div>

          {/* Selector de meta */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Meta de nota definitiva
              </span>
              <div className="flex items-center gap-1.5">
                {chipsMeta.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setMeta(chip);
                      setMetaInput(String(chip));
                    }}
                    className={`rounded-lg px-2 py-0.5 font-mono text-xs tabular-nums transition-colors ${
                      Math.abs(meta - chip) < 0.05
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={100}
                  step={0.5}
                  value={metaInput}
                  onChange={(e) => {
                    setMetaInput(e.target.value);
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 0 && n <= 100) {
                      setMeta(n);
                    }
                  }}
                  aria-label="Meta personalizada"
                  className="w-14 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F19] px-1.5 py-0.5 font-mono text-xs text-center tabular-nums"
                />
              </div>
            </div>

            {/* Banner "¿Cuánto necesito?" */}
            <div
              className={`rounded-xl border p-3.5 ${
                resultado.estadoMeta === 'alcanzada'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                  : resultado.estadoMeta === 'imposible'
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                    : 'border-indigo-500/35 bg-indigo-500/10 text-indigo-900 dark:text-indigo-100'
              }`}
            >
              {resultado.estadoMeta === 'alcanzada' && (
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500 dark:text-emerald-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold">
                      ✅ Ya pasaste, aunque saques 0 en lo que falta
                    </p>
                    <p className="text-xs opacity-80 mt-0.5">
                      Llevas {formatearNota(resultado.acumulado)} pts asegurados (meta: {formatearNota(meta)}).
                    </p>
                  </div>
                </div>
              )}

              {resultado.estadoMeta === 'posible' && (
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-medium">
                      Necesitas{' '}
                      <strong className="font-mono text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-300">
                        {formatearNota(resultado.necesito)}
                      </strong>{' '}
                      en promedio en lo que queda
                    </p>
                  </div>

                  {resultado.desglosePendientes.length > 0 && (
                    <div className="space-y-1 border-t border-indigo-500/20 pt-2">
                      <span className="text-[11px] opacity-75">
                        Desglose por ítem pendiente (sacando igual en todos):
                      </span>
                      <ul className="space-y-1">
                        {resultado.desglosePendientes.map((p) => (
                          <li
                            key={p.id}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="truncate pr-2">
                              C{p.corteIndex + 1} · {p.nombre}{' '}
                              <span className="opacity-65 font-mono">
                                ({p.pesoEfectivoPct}% total)
                              </span>
                            </span>
                            <span className="font-mono font-semibold tabular-nums">
                              {formatearNota(p.notaNecesaria)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {resultado.estadoMeta === 'imposible' && (
                <div className="flex items-start gap-2.5">
                  <XCircle className="h-5 w-5 shrink-0 text-rose-500 dark:text-rose-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold">
                      ❌ Ya no alcanza para la meta ({formatearNota(meta)})
                    </p>
                    <p className="text-xs opacity-85 mt-0.5">
                      Máxima definitiva posible sacando 100 en todo lo que falta:{' '}
                      <strong className="font-mono tabular-nums">
                        {formatearNota(resultado.maximaPosible)}
                      </strong>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Escenarios rápidos */}
          {resultado.porcentajeRestante > 0 && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Escenarios si sacas en lo que falta...
              </span>
              <div className="grid grid-cols-4 gap-2">
                {resultado.escenarios.map((esc) => (
                  <div
                    key={esc.notaEnRestante}
                    className="rounded-xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0F19] p-2 text-center"
                  >
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                      Si sacas {esc.notaEnRestante}
                    </span>
                    <span
                      className={`block font-mono text-sm font-bold tabular-nums mt-0.5 ${claseColorNota(
                        esc.definitiva,
                        ajustes.notaMinima
                      )}`}
                    >
                      {formatearNota(esc.definitiva)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Modo "qué pasa si" */}
          {pendientesReales.length > 0 && (
            <div className="border-t border-slate-200 dark:border-white/8 pt-3 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    if (whatIfOpen) {
                      setWhatIfOpen(false);
                      setSimulacion({});
                    } else {
                      const inicial: Record<string, number> = {};
                      for (const p of pendientesReales) {
                        inicial[p.id] = 70;
                      }
                      setSimulacion(inicial);
                      setWhatIfOpen(true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Sliders className="h-3.5 w-3.5" />
                  {whatIfOpen ? 'Cerrar modo "qué pasa si"' : 'Simular modo "qué pasa si"'}
                </button>

                {whatIfOpen && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSimulacion({})}
                      className="text-[11px] text-slate-500 hover:text-slate-300"
                    >
                      Reiniciar
                    </button>
                    <button
                      type="button"
                      onClick={confirmarSimulacion}
                      className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors"
                    >
                      Aplicar notas
                    </button>
                  </div>
                )}
              </div>

              {whatIfOpen && (
                <div className="space-y-2.5 rounded-xl border border-indigo-500/20 bg-indigo-500/[0.04] p-3">
                  {pendientesReales.map((p) => {
                    const val = simulacion[p.id] ?? 70;
                    return (
                      <div key={p.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate pr-2 text-slate-700 dark:text-slate-200">
                            C{p.corteIndex + 1} · {p.nombre}
                          </span>
                          <span
                            className={`font-mono font-bold tabular-nums ${claseColorNota(
                              val,
                              ajustes.notaMinima
                            )}`}
                          >
                            {val.toFixed(1)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={0.5}
                          value={val}
                          onChange={(e) =>
                            setSimulacion((prev) => ({
                              ...prev,
                              [p.id]: Number(e.target.value),
                            }))
                          }
                          aria-label={`Simular nota para ${p.nombre}`}
                          className="w-full accent-indigo-500 cursor-pointer"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
