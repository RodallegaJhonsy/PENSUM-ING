import { useStore } from '@nanostores/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  History,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import GradeCalculator from '@/components/GradeCalculator';
import { pensumPorCodigo } from '@/data/pensum';
import {
  crearCortesVacios,
  formatearNota,
  obtenerDefinitivaIntento,
} from '@/lib/grades';
import type { Corte, EstadoDerivado, Intento } from '@/lib/types';
import { claseBadgeNota, ESTILOS_ESTADO } from '@/lib/ui';
import {
  obtenerDesbloqueadosDirectos,
  obtenerPrerequisitosDirectos,
  obtenerRequisitosFaltantes,
} from '@/lib/unlock';
import {
  $ajustes,
  $estados,
  $materiaActiva,
  $progreso,
  actualizarIntentoActual,
  agregarNuevoIntento,
  agregarToast,
  eliminarIntento,
  limpiarProgresoMateria,
  marcarComoCursando,
  periodoActualSugerido,
  registrarDefinitivaDirecta,
} from '@/stores/progress';

function IconoEstado({ estado, className = 'h-4 w-4' }: { estado: EstadoDerivado; className?: string }) {
  switch (estado) {
    case 'aprobada':
      return <CheckCircle2 className={className} />;
    case 'cursando':
      return <Clock className={className} />;
    case 'disponible':
      return <Unlock className={className} />;
    case 'bloqueada':
      return <Lock className={className} />;
    case 'perdida':
      return <AlertTriangle className={className} />;
  }
}

export default function CourseDetailModal() {
  const codigoActivo = useStore($materiaActiva);
  const progresoMapa = useStore($progreso);
  const estados = useStore($estados);
  const ajustes = useStore($ajustes);

  const [modoYaLaVi, setModoYaLaVi] = useState(false);
  const [notaDirecta, setNotaDirecta] = useState('');
  const [periodoDirecto, setPeriodoDirecto] = useState(periodoActualSugerido());
  const [intentoSeleccionadoIdx, setIntentoSeleccionadoIdx] = useState<number>(0);

  const materia = codigoActivo ? pensumPorCodigo.get(codigoActivo) ?? null : null;
  const progreso = codigoActivo ? progresoMapa[codigoActivo] : undefined;
  const estado: EstadoDerivado = codigoActivo ? estados[codigoActivo] ?? 'disponible' : 'disponible';

  useEffect(() => {
    setModoYaLaVi(false);
    setNotaDirecta('');
    setPeriodoDirecto(periodoActualSugerido());
    if (progreso && progreso.intentos.length > 0) {
      setIntentoSeleccionadoIdx(progreso.intentos.length - 1);
    } else {
      setIntentoSeleccionadoIdx(0);
    }
  }, [codigoActivo, progreso?.intentos.length]);

  useEffect(() => {
    if (!codigoActivo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') $materiaActiva.set(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [codigoActivo]);

  const prereqs = useMemo(
    () => (codigoActivo ? obtenerPrerequisitosDirectos(codigoActivo) : []),
    [codigoActivo]
  );
  const desbloquea = useMemo(
    () => (codigoActivo ? obtenerDesbloqueadosDirectos(codigoActivo) : []),
    [codigoActivo]
  );
  const faltantes = useMemo(
    () =>
      materia ? obtenerRequisitosFaltantes(materia, progresoMapa, ajustes.notaMinima) : [],
    [materia, progresoMapa, ajustes.notaMinima]
  );

  const intentos = progreso?.intentos ?? [];
  const intentoActual: Intento | null =
    intentos.length > 0
      ? intentos[Math.min(intentoSeleccionadoIdx, intentos.length - 1)] ?? null
      : null;

  const cortesParaEditor: [Corte, Corte, Corte] = useMemo(() => {
    if (intentoActual) return intentoActual.cortes;
    return crearCortesVacios(ajustes.pesosDefecto);
  }, [intentoActual, ajustes.pesosDefecto]);

  const handleChangeCortes = (nextCortes: [Corte, Corte, Corte]) => {
    if (!codigoActivo) return;
    if (intentoActual) {
      const { definitivaDirecta: _removed, ...resto } = intentoActual;
      const actualizado: Intento = {
        ...resto,
        cortes: nextCortes,
      };
      const def = obtenerDefinitivaIntento(actualizado);
      actualizarIntentoActual(
        codigoActivo,
        actualizado,
        def !== null ? 'cursada' : 'cursando'
      );
    } else {
      const nuevo: Intento = {
        id: `int-${Date.now()}`,
        periodo: periodoActualSugerido(),
        cortes: nextCortes,
      };
      const def = obtenerDefinitivaIntento(nuevo);
      actualizarIntentoActual(
        codigoActivo,
        nuevo,
        def !== null ? 'cursada' : 'cursando'
      );
    }
  };

  const handleGuardarDefinitivaDirecta = (
    e: React.SyntheticEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    if (!codigoActivo) return;
    const val = Number(notaDirecta);
    if (!Number.isFinite(val) || val < 0 || val > 100) return;
    registrarDefinitivaDirecta(codigoActivo, val, periodoDirecto.trim() || periodoActualSugerido());
    setModoYaLaVi(false);
    setNotaDirecta('');
    agregarToast(`Definitiva registrada para ${materia?.nombre}.`, 'success');
  };

  const estilo = ESTILOS_ESTADO[estado];

  return (
    <AnimatePresence>
      {materia && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-detail-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => $materiaActiva.set(null)}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0F1523] shadow-2xl overflow-hidden"
          >
            {/* Indicador drag mobile */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-white/20" />
            </div>

            {/* Cabecera */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-white/[0.08] px-5 py-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 rounded-lg px-2 py-0.5">
                    {materia.codigo}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Semestre {materia.semestre} · {materia.creditos}{' '}
                    {materia.creditos === 1 ? 'crédito' : 'créditos'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${estilo.badgeClass}`}
                  >
                    <IconoEstado estado={estado} className="h-3 w-3" />
                    {estilo.label}
                  </span>
                </div>
                <h2
                  id="course-detail-title"
                  className="text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-snug"
                >
                  {materia.nombre}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => $materiaActiva.set(null)}
                aria-label="Cerrar detalle de materia"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Cuerpo scrollable */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Prerequisitos y Desbloqueos clicables */}
              {(prereqs.length > 0 || desbloquea.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#121826] p-3 space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Prerequisitos
                    </span>
                    {prereqs.length === 0 ? (
                      <p className="text-xs text-slate-400">Sin prerequisitos</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {prereqs.map((reqCode) => {
                          const reqMat = pensumPorCodigo.get(reqCode);
                          const falta = faltantes.includes(reqCode);
                          return (
                            <button
                              key={reqCode}
                              type="button"
                              onClick={() => $materiaActiva.set(reqCode)}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition-colors text-left ${
                                falta
                                  ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                              }`}
                            >
                              {falta ? (
                                <Lock className="h-3 w-3 shrink-0" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3 shrink-0" />
                              )}
                              <span className="font-mono text-[11px]">{reqCode}</span>
                              <span className="truncate max-w-[140px]">
                                {reqMat?.nombre}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#121826] p-3 space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Desbloquea
                    </span>
                    {desbloquea.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No es requisito de otra materia
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {desbloquea.map((nextCode) => {
                          const nextMat = pensumPorCodigo.get(nextCode);
                          return (
                            <button
                              key={nextCode}
                              type="button"
                              onClick={() => $materiaActiva.set(nextCode)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/25 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 px-2 py-1 text-xs font-medium transition-colors text-left"
                            >
                              <ArrowRight className="h-3 w-3 shrink-0" />
                              <span className="font-mono text-[11px]">{nextCode}</span>
                              <span className="truncate max-w-[140px]">
                                {nextMat?.nombre}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Acciones rápidas de estado */}
              <div className="flex flex-wrap items-center gap-2">
                {estado !== 'cursando' && (
                  <button
                    type="button"
                    onClick={() => {
                      marcarComoCursando(materia.codigo);
                      agregarToast(`Marcada como cursando: ${materia.nombre}`, 'info');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {estado === 'perdida' ? 'Repetir este semestre' : 'Marcar como cursando'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setModoYaLaVi((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121826] hover:bg-slate-100 dark:hover:bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <BookOpen className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                  Ya la vi (definitiva directa)
                </button>

                {progreso && (
                  <button
                    type="button"
                    onClick={() => {
                      limpiarProgresoMateria(materia.codigo);
                      agregarToast(`Registro borrado: ${materia.nombre}`, 'info');
                    }}
                    className="ml-auto inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reiniciar materia
                  </button>
                )}
              </div>

              {/* Formulario rápido "Ya la vi" */}
              {modoYaLaVi && (
                <form
                  onSubmit={handleGuardarDefinitivaDirecta}
                  className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4 space-y-3"
                >
                  <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                    Ingresa la nota definitiva directamente (ideal para materias que ya cursaste sin detalle por corte):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Nota definitiva (0–100)
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        max={100}
                        step={0.1}
                        placeholder="Ej. 78.5"
                        value={notaDirecta}
                        onChange={(e) => setNotaDirecta(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] px-3 py-2 font-mono text-sm tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        Periodo
                      </label>
                      <input
                        type="text"
                        placeholder="2025-2"
                        value={periodoDirecto}
                        onChange={(e) => setPeriodoDirecto(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        type="submit"
                        className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition-colors"
                      >
                        Guardar nota
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoYaLaVi(false)}
                        className="rounded-xl px-2.5 py-2 text-xs text-slate-500 hover:text-slate-200"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* Historial de intentos */}
              {intentos.length > 0 && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#121826] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <History className="h-3.5 w-3.5 text-indigo-400" />
                      Historial de intentos ({intentos.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        agregarNuevoIntento(materia.codigo);
                        setIntentoSeleccionadoIdx(intentos.length);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10"
                    >
                      <Plus className="h-3 w-3" />
                      Nuevo intento
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {intentos.map((int, idx) => {
                      const def = obtenerDefinitivaIntento(int);
                      const activo = idx === Math.min(intentoSeleccionadoIdx, intentos.length - 1);
                      const esMasReciente = idx === intentos.length - 1;
                      return (
                        <div
                          key={int.id}
                          className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs transition-colors ${
                            activo
                              ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F19] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setIntentoSeleccionadoIdx(idx)}
                            className="flex items-center gap-2"
                          >
                            <span className="font-mono text-[11px]">
                              #{idx + 1} ({int.periodo})
                            </span>
                            <span
                              className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${claseBadgeNota(
                                def,
                                ajustes.notaMinima
                              )}`}
                            >
                              {def !== null ? formatearNota(def) : 'En curso'}
                            </span>
                            {esMasReciente && intentos.length > 1 && (
                              <span className="text-[10px] text-cyan-500 font-medium">
                                actual
                              </span>
                            )}
                          </button>
                          {intentos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => eliminarIntento(materia.codigo, int.id)}
                              aria-label={`Eliminar intento ${idx + 1}`}
                              className="text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {intentos.length > 1 && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      El promedio general usa siempre el intento más reciente.
                    </p>
                  )}
                </div>
              )}

              {/* Si el intento actual tiene definitiva directa, mostrar resumen con opción a pasar a cortes */}
              {intentoActual?.definitivaDirecta !== undefined ? (
                <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#121826] p-5 text-center space-y-3">
                  <span className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Definitiva directa registrada ({intentoActual.periodo})
                  </span>
                  <div
                    className={`font-mono text-4xl font-bold tabular-nums ${
                      intentoActual.definitivaDirecta >= ajustes.notaMinima
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatearNota(intentoActual.definitivaDirecta)}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {intentoActual.definitivaDirecta >= ajustes.notaMinima
                      ? 'Materia aprobada.'
                      : 'Materia perdida. Puedes repetirla en un nuevo intento o editar la nota.'}
                  </p>
                  <div className="flex justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setNotaDirecta(String(intentoActual.definitivaDirecta));
                        setPeriodoDirecto(intentoActual.periodo);
                        setModoYaLaVi(true);
                      }}
                      className="rounded-xl border border-slate-200 dark:border-white/10 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      Cambiar definitiva
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleChangeCortes(crearCortesVacios(ajustes.pesosDefecto))
                      }
                      className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 px-3 py-1.5 text-xs font-medium hover:bg-indigo-500/20"
                    >
                      Desglosar por cortes
                    </button>
                  </div>
                </div>
              ) : (
                <GradeCalculator
                  cortes={cortesParaEditor}
                  onChangeCortes={handleChangeCortes}
                />
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
