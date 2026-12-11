import { useStore } from '@nanostores/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Download,
  Monitor,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Tema } from '@/lib/types';
import {
  $ajustes,
  actualizarAjustes,
  agregarToast,
  exportarDatos,
  importarDatos,
  reiniciarTodo,
  restaurarNotasRegistro,
  SCHEMA_VERSION,
} from '@/stores/progress';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export default function SettingsModal({ open, onClose }: SettingsModalProps) {
  const ajustes = useStore($ajustes);
  const [notaMinima, setNotaMinima] = useState(String(ajustes.notaMinima));
  const [pesos, setPesos] = useState<[string, string, string]>([
    String(ajustes.pesosDefecto[0]),
    String(ajustes.pesosDefecto[1]),
    String(ajustes.pesosDefecto[2]),
  ]);

  const [pendingImport, setPendingImport] = useState<unknown | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setNotaMinima(String(ajustes.notaMinima));
      setPesos([
        String(ajustes.pesosDefecto[0]),
        String(ajustes.pesosDefecto[1]),
        String(ajustes.pesosDefecto[2]),
      ]);
      setPendingImport(null);
      setImportError(null);
      setResetStep(0);
    }
  }, [open, ajustes]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const sumaPesos =
    (Number(pesos[0]) || 0) + (Number(pesos[1]) || 0) + (Number(pesos[2]) || 0);
  const pesosValidos = Math.abs(sumaPesos - 100) <= 0.05;
  const notaMinNum = Number(notaMinima);
  const notaMinValida =
    Number.isFinite(notaMinNum) && notaMinNum >= 1 && notaMinNum <= 99;

  const guardarReglas = () => {
    if (!pesosValidos || !notaMinValida) return;
    actualizarAjustes({
      notaMinima: Math.round(notaMinNum * 10) / 10,
      pesosDefecto: [
        Number(pesos[0]) || 0,
        Number(pesos[1]) || 0,
        Number(pesos[2]) || 0,
      ],
    });
    agregarToast('Reglas académicas actualizadas.', 'success');
  };

  const cambiarTema = (tema: Tema) => {
    actualizarAjustes({ tema });
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = tema === 'dark' || (tema === 'system' && prefersDark);
    document.documentElement.classList.toggle('dark', isDark);
  };

  const handleExport = () => {
    const payload = exportarDatos();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const fecha = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `mi-pensum-backup-${fecha}.json`;
    a.click();
    URL.revokeObjectURL(url);
    agregarToast('Respaldo JSON descargado.', 'success');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setPendingImport(parsed);
      } catch {
        setImportError('No se pudo leer el archivo. Asegúrate de que sea un JSON válido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmarImportacion = () => {
    if (!pendingImport) return;
    const res = importarDatos(pendingImport);
    if (!res.ok) {
      setImportError(res.error ?? 'Error al importar.');
      setPendingImport(null);
    } else {
      setPendingImport(null);
      onClose();
    }
  };

  const handleResetClick = () => {
    if (resetStep === 0) {
      setResetStep(1);
    } else if (resetStep === 1) {
      setResetStep(2);
    } else {
      reiniciarTodo();
      setResetStep(0);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121826] shadow-2xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 dark:border-white/8 bg-white/90 dark:bg-[#121826]/90 backdrop-blur-md px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Settings className="h-5 w-5 text-indigo-500 dark:text-indigo-400" />
                <h2 id="settings-title" className="text-base font-semibold">
                  Ajustes y Datos
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar ajustes"
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 dark:text-slate-400 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-6">
              {/* Apariencia */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Apariencia
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'dark', label: 'Oscuro', Icon: Moon },
                      { id: 'light', label: 'Claro', Icon: Sun },
                      { id: 'system', label: 'Sistema', Icon: Monitor },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = ajustes.tema === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => cambiarTema(id)}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all ${
                          active
                            ? 'border-indigo-500 bg-indigo-500/12 text-indigo-600 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/5 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Reglas académicas */}
              <section className="space-y-3 border-t border-slate-200 dark:border-white/8 pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Reglas académicas (escala 0–100)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="nota-minima-input"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Nota mínima aprobatoria
                    </label>
                    <input
                      id="nota-minima-input"
                      type="number"
                      min={1}
                      max={99}
                      step={0.5}
                      value={notaMinima}
                      onChange={(e) => setNotaMinima(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div className="flex items-end">
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Los estados (aprobada/perdida) y colores de notas se recalculan al instante.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Fórmula del promedio
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => actualizarAjustes({ tipoPromedio: 'simple' })}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium text-left transition-colors ${
                        ajustes.tipoPromedio === 'simple'
                          ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="block font-semibold">Simple (Academusoft)</span>
                      <span className="text-[11px] opacity-75">Σ notas / materias</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => actualizarAjustes({ tipoPromedio: 'ponderado' })}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium text-left transition-colors ${
                        ajustes.tipoPromedio === 'ponderado'
                          ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="block font-semibold">Ponderado</span>
                      <span className="text-[11px] opacity-75">Por créditos</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Pesos por defecto de los cortes (%)
                    </span>
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        pesosValidos
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      Suma: {sumaPesos}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx}>
                        <label
                          htmlFor={`peso-corte-${idx}`}
                          className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1"
                        >
                          Corte {idx + 1}
                        </label>
                        <input
                          id={`peso-corte-${idx}`}
                          type="number"
                          min={0}
                          max={100}
                          value={pesos[idx]}
                          onChange={(e) => {
                            const next: [string, string, string] = [...pesos] as [
                              string,
                              string,
                              string,
                            ];
                            next[idx] = e.target.value;
                            setPesos(next);
                          }}
                          className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 font-mono text-sm tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                  {!pesosValidos && (
                    <p className="mt-1.5 text-xs text-rose-500">
                      Los tres cortes deben sumar exactamente 100 %.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!pesosValidos || !notaMinValida}
                  onClick={guardarReglas}
                  className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  Guardar reglas académicas
                </button>
              </section>

              {/* Exportar / Importar */}
              <section className="space-y-3 border-t border-slate-200 dark:border-white/8 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Respaldo de datos
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">
                    schema v{SCHEMA_VERSION}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tus datos se guardan automáticamente en este navegador. Exporta un JSON para respaldarlos o moverlos a otro dispositivo.
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 px-3 py-2.5 text-sm font-medium transition-colors"
                  >
                    <Download className="h-4 w-4 text-cyan-500 dark:text-cyan-400" />
                    Exportar JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 px-3 py-2.5 text-sm font-medium transition-colors"
                  >
                    <Upload className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
                    Importar JSON
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>

                {importError && (
                  <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
                    {importError}
                  </p>
                )}

                {pendingImport !== null && (
                  <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
                      <p>
                        Importar este archivo <strong>sobreescribirá</strong> tu progreso y ajustes actuales. ¿Deseas continuar?
                      </p>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setPendingImport(null)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={confirmarImportacion}
                        className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950"
                      >
                        Sí, sobreescribir
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Zona de peligro */}
              <section className="space-y-2.5 border-t border-slate-200 dark:border-white/8 pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-500">
                  Zona de reinicio
                </h3>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Vuelve a cargar tus 36 materias aprobadas del registro académico (Semestres 1–5, 90 créditos).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      restaurarNotasRegistro();
                      onClose();
                    }}
                    className="shrink-0 rounded-xl border border-indigo-500/40 px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/15 transition-colors"
                  >
                    Restaurar mis notas
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/5 p-3.5">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {resetStep === 0 &&
                      'Borra todas tus notas, intentos y vuelve a los ajustes iniciales.'}
                    {resetStep === 1 &&
                      '¿Seguro? Esta acción no se puede deshacer. Pulsa de nuevo para confirmar.'}
                    {resetStep === 2 &&
                      'Última confirmación: pulsa el botón rojo para borrar todo definitivamente.'}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    {resetStep > 0 && (
                      <button
                        type="button"
                        onClick={() => setResetStep(0)}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400"
                      >
                        Cancelar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleResetClick}
                      className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                        resetStep === 2
                          ? 'bg-rose-600 hover:bg-rose-500 text-white'
                          : 'border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15'
                      }`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {resetStep === 0
                        ? 'Reiniciar todo'
                        : resetStep === 1
                          ? 'Confirmar (1/2)'
                          : 'Borrar todo (2/2)'}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
