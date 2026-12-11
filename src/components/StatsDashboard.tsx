import { useStore } from '@nanostores/react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  Calculator,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import AnimatedNumber from '@/components/AnimatedNumber';
import { pensum, SEMESTRES, TOTAL_CREDITOS } from '@/data/pensum';
import {
  calcularNotas,
  calcularPromedio,
  calcularPromedioNecesarioSemestre,
  formatearNota,
  formatearPromedio,
  redondear1Decimal,
} from '@/lib/grades';
import { claseBadgeNota, claseColorNota } from '@/lib/ui';
import { obtenerDefinitivaActual, obtenerUltimoIntento } from '@/lib/unlock';
import { $ajustes, $estados, $progreso, $resumenCarrera } from '@/stores/progress';

type ModoProyeccion = 'parcial' | 'necesito';

export default function StatsDashboard() {
  const progresoMapa = useStore($progreso);
  const estados = useStore($estados);
  const ajustes = useStore($ajustes);
  const resumen = useStore($resumenCarrera);

  const [hydrated, setHydrated] = useState(false);
  const [modoProyeccion, setModoProyeccion] = useState<ModoProyeccion>('parcial');
  const [metaAcumulado, setMetaAcumulado] = useState<string>('75');
  const [creditosSimSemestre, setCreditosSimSemestre] = useState<string>('15');

  useEffect(() => {
    setHydrated(true);
  }, []);

  // Sincronizar créditos del simulador con los créditos actualmente cursando si existen
  useEffect(() => {
    if (hydrated && resumen.creditosCursando > 0) {
      setCreditosSimSemestre(String(resumen.creditosCursando));
    }
  }, [hydrated, resumen.creditosCursando]);

  const stats = useMemo(() => {
    if (!hydrated) {
      return {
        porSemestre: SEMESTRES.map((s) => ({
          semestre: s,
          promedio: null as number | null,
          materiasConNota: 0,
          creditosConNota: 0,
        })),
        creditosConDefinitiva: 0,
        mejor: null as { nombre: string; codigo: string; nota: number; semestre: number } | null,
        peor: null as { nombre: string; codigo: string; nota: number; semestre: number } | null,
        enRiesgo: [] as {
          codigo: string;
          nombre: string;
          necesito: number;
          acumulado: number;
        }[],
        promedioProyectado: null as number | null,
        materiasProyectadas: 0,
      };
    }

    const entradasDefinitivas: { nota: number; creditos: number }[] = [];
    const entradasProyectadas: { nota: number; creditos: number }[] = [];
    let creditosConDefinitiva = 0;
    let materiasProyectadas = 0;

    let mejor: { nombre: string; codigo: string; nota: number; semestre: number } | null =
      null;
    let peor: { nombre: string; codigo: string; nota: number; semestre: number } | null =
      null;
    const enRiesgo: {
      codigo: string;
      nombre: string;
      necesito: number;
      acumulado: number;
    }[] = [];

    for (const m of pensum) {
      const prog = progresoMapa[m.codigo];
      const def = obtenerDefinitivaActual(prog);
      const estado = estados[m.codigo];

      if (def !== null) {
        entradasDefinitivas.push({ nota: def, creditos: m.creditos });
        entradasProyectadas.push({ nota: def, creditos: m.creditos });
        creditosConDefinitiva += m.creditos;

        if (!mejor || def > mejor.nota) {
          mejor = { nombre: m.nombre, codigo: m.codigo, nota: def, semestre: m.semestre };
        }
        if (!peor || def < peor.nota) {
          peor = { nombre: m.nombre, codigo: m.codigo, nota: def, semestre: m.semestre };
        }
      } else if (estado === 'cursando') {
        const ultimo = obtenerUltimoIntento(prog);
        if (ultimo) {
          const calc = calcularNotas(ultimo.cortes, ajustes.notaMinima);
          if (calc.estadoMeta !== 'alcanzada' && calc.necesito > 80) {
            enRiesgo.push({
              codigo: m.codigo,
              nombre: m.nombre,
              necesito: calc.necesito,
              acumulado: calc.acumulado,
            });
          }

          let notaEstimada: number | null = null;
          if (modoProyeccion === 'parcial') {
            notaEstimada = calc.promedioParcial;
          } else {
            // Proyección con "necesito" para aprobar (limitada a 0-100)
            if (calc.estadoMeta === 'alcanzada') {
              notaEstimada = calc.acumulado;
            } else if (calc.estadoMeta === 'imposible') {
              notaEstimada = calc.maximaPosible;
            } else {
              notaEstimada = ajustes.notaMinima;
            }
          }

          if (notaEstimada !== null) {
            entradasProyectadas.push({
              nota: redondear1Decimal(notaEstimada),
              creditos: m.creditos,
            });
            materiasProyectadas += 1;
          }
        }
      }
    }

    const porSemestre = SEMESTRES.map((sem) => {
      const items = pensum
        .filter((m) => m.semestre === sem)
        .flatMap((m) => {
          const nota = obtenerDefinitivaActual(progresoMapa[m.codigo]);
          return nota !== null ? [{ nota, creditos: m.creditos as number }] : [];
        });

      return {
        semestre: sem,
        promedio: calcularPromedio(items, ajustes.tipoPromedio),
        materiasConNota: items.length,
        creditosConNota: items.reduce((a, b) => a + b.creditos, 0),
      };
    });

    return {
      porSemestre,
      creditosConDefinitiva,
      mejor,
      peor,
      enRiesgo: enRiesgo.sort((a, b) => b.necesito - a.necesito),
      promedioProyectado:
        materiasProyectadas > 0
          ? calcularPromedio(entradasProyectadas, ajustes.tipoPromedio)
          : null,
      materiasProyectadas,
    };
  }, [hydrated, progresoMapa, estados, ajustes.notaMinima, ajustes.tipoPromedio, modoProyeccion]);

  // Simulador: ¿qué promedio necesito este semestre para llegar a X?
  const promedioNecesarioSim = useMemo(() => {
    const metaNum = Number(metaAcumulado);
    const credSem = Number(creditosSimSemestre);
    if (!Number.isFinite(metaNum) || !Number.isFinite(credSem) || credSem <= 0) {
      return null;
    }
    return calcularPromedioNecesarioSemestre(
      resumen.promedioGeneral,
      stats.creditosConDefinitiva,
      credSem,
      metaNum
    );
  }, [metaAcumulado, creditosSimSemestre, resumen.promedioGeneral, stats.creditosConDefinitiva]);

  // Datos para gráfica SVG de evolución por semestre
  const puntosGrafica = stats.porSemestre.filter((s) => s.promedio !== null);

  // Anillo de créditos SVG
  const radioAnillo = 54;
  const circunferencia = 2 * Math.PI * radioAnillo;
  const pctCreditos = hydrated ? resumen.creditosAprobados / TOTAL_CREDITOS : 0;
  const dashOffset = circunferencia * (1 - pctCreditos);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/25 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
          <BarChart3 className="h-3.5 w-3.5" />
          {ajustes.tipoPromedio === 'simple'
            ? 'Promedio aritmético simple (Academusoft)'
            : 'Rendimiento académico ponderado por créditos'}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Promedios y Estadísticas
        </h1>
      </div>

      {/* Fila Hero: Promedio General + Promedio Proyectado + Anillo de Créditos */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Promedio General Acumulado */}
        <div className="md:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-6 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Promedio general acumulado
            </span>
            <Award className="h-5 w-5 text-indigo-500 dark:text-indigo-400" />
          </div>

          <div className="my-4">
            {hydrated && resumen.promedioGeneral !== null ? (
              <AnimatedNumber
                value={resumen.promedioGeneral}
                decimals={2}
                className={`text-5xl sm:text-6xl font-bold tracking-tight ${claseColorNota(
                  resumen.promedioGeneral,
                  ajustes.notaMinima
                )}`}
              />
            ) : (
              <span className="font-mono text-5xl font-bold text-slate-300 dark:text-slate-600">
                —
              </span>
            )}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {stats.creditosConDefinitiva > 0
                ? `Calculado sobre ${stats.creditosConDefinitiva} créditos con nota definitiva.`
                : 'Registra al menos una materia con definitiva en el pensum para ver tu promedio.'}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 dark:border-white/[0.06] pt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Nota mínima aprobatoria</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {ajustes.notaMinima.toFixed(1)}
            </span>
          </div>
        </div>

        {/* Promedio Proyectado */}
        <div className="md:col-span-4 rounded-2xl border border-indigo-500/25 bg-gradient-to-b from-indigo-500/[0.06] to-white dark:to-[#121826] p-6 flex flex-col justify-between shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
              Promedio proyectado
            </span>
            <span className="rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
              Proyección
            </span>
          </div>

          <div className="my-4">
            {stats.promedioProyectado !== null ? (
              <AnimatedNumber
                value={stats.promedioProyectado}
                decimals={2}
                className={`text-4xl sm:text-5xl font-bold tracking-tight ${claseColorNota(
                  stats.promedioProyectado,
                  ajustes.notaMinima
                )}`}
              />
            ) : (
              <span className="font-mono text-4xl font-bold text-slate-300 dark:text-slate-600">
                —
              </span>
            )}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {stats.materiasProyectadas > 0
                ? `Incluye ${stats.materiasProyectadas} materia(s) en curso.`
                : 'Marca materias como "cursando" con notas parciales para proyectar.'}
            </p>
          </div>

          <div className="flex rounded-xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0B0F19] p-0.5">
            <button
              type="button"
              onClick={() => setModoProyeccion('parcial')}
              className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                modoProyeccion === 'parcial'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Nota parcial actual
            </button>
            <button
              type="button"
              onClick={() => setModoProyeccion('necesito')}
              className={`flex-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                modoProyeccion === 'necesito'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Con "necesito"
            </button>
          </div>
        </div>

        {/* Anillo de Créditos */}
        <div className="md:col-span-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-6 flex flex-col items-center justify-center shadow-sm">
          <div className="relative flex items-center justify-center">
            <svg width="136" height="136" className="-rotate-90">
              <circle
                cx="68"
                cy="68"
                r={radioAnillo}
                fill="none"
                stroke="currentColor"
                strokeWidth="10"
                className="text-slate-100 dark:text-white/[0.07]"
              />
              <circle
                cx="68"
                cy="68"
                r={radioAnillo}
                fill="none"
                stroke="url(#grad-creditos)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circunferencia}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700 ease-out"
              />
              <defs>
                <linearGradient id="grad-creditos" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="55%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <AnimatedNumber
                value={hydrated ? resumen.porcentajeAvance : 0}
                decimals={0}
                suffix="%"
                className="text-2xl font-bold text-slate-900 dark:text-white"
              />
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                completado
              </span>
            </div>
          </div>

          <div className="mt-3 text-center space-y-0.5">
            <p className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
              {hydrated ? resumen.creditosAprobados : 0} aprobados ·{' '}
              {hydrated ? TOTAL_CREDITOS - resumen.creditosAprobados : TOTAL_CREDITOS} pendientes
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {hydrated ? resumen.materiasAprobadas : 0} de 65 materias
            </p>
          </div>
        </div>
      </div>

      {/* Gráfica de evolución por semestre + Tarjetas por semestre */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-5 sm:p-6 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Evolución del promedio por semestre
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Promedio ponderado por créditos de las materias con definitiva en cada semestre.
            </p>
          </div>
        </div>

        {/* Gráfica SVG */}
        {puntosGrafica.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 720 220"
              className="w-full min-w-[540px] h-52"
              role="img"
              aria-label="Gráfica de promedio por semestre"
            >
              {/* Líneas horizontales guía */}
              {[0, 25, 50, 75, 100].map((val) => {
                const y = 190 - (val / 100) * 160;
                return (
                  <g key={val}>
                    <line
                      x1="40"
                      y1={y}
                      x2="700"
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-white/[0.06]"
                      strokeDasharray={val === 0 ? undefined : '4 4'}
                    />
                    <text
                      x="30"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Línea de nota mínima */}
              {(() => {
                const yMin = 190 - (ajustes.notaMinima / 100) * 160;
                return (
                  <line
                    x1="40"
                    y1={yMin}
                    x2="700"
                    y2={yMin}
                    stroke="#f59e0b"
                    strokeOpacity="0.45"
                    strokeDasharray="6 4"
                    strokeWidth="1.5"
                  />
                );
              })()}

              {/* Barras + línea de tendencia */}
              {stats.porSemestre.map((item, idx) => {
                const cx = 78 + idx * 72;
                const val = item.promedio;
                const barH = val !== null ? (val / 100) * 160 : 0;
                const y = 190 - barH;
                return (
                  <g key={item.semestre}>
                    {val !== null ? (
                      <>
                        <rect
                          x={cx - 18}
                          y={y}
                          width="36"
                          height={barH}
                          rx="8"
                          className="fill-indigo-500/25 dark:fill-indigo-400/25"
                        />
                        <circle
                          cx={cx}
                          cy={y}
                          r="4.5"
                          className="fill-cyan-500 dark:fill-cyan-400"
                        />
                        <text
                          x={cx}
                          y={y - 10}
                          textAnchor="middle"
                          className="fill-slate-700 dark:fill-slate-200 text-[11px] font-mono font-bold"
                        >
                          {val.toFixed(2)}
                        </text>
                      </>
                    ) : (
                      <rect
                        x={cx - 18}
                        y={184}
                        width="36"
                        height="6"
                        rx="3"
                        className="fill-slate-200 dark:fill-white/[0.06]"
                      />
                    )}
                    <text
                      x={cx}
                      y="210"
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
                    >
                      S{item.semestre}
                    </text>
                  </g>
                );
              })}

              {/* Polilínea conectando semestres con nota */}
              {puntosGrafica.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={puntosGrafica
                    .map((p) => {
                      const cx = 78 + (p.semestre - 1) * 72;
                      const cy = 190 - ((p.promedio ?? 0) / 100) * 160;
                      return `${cx},${cy}`;
                    })
                    .join(' ')}
                />
              )}
            </svg>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/10 py-10 text-center text-sm text-slate-400">
            Aún no hay definitivas registradas para graficar la evolución por semestre.
          </div>
        )}

        {/* Tarjetas por semestre */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {stats.porSemestre.map((s) => (
            <div
              key={s.semestre}
              className="rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0B0F19] p-2.5 text-center"
            >
              <span className="block font-mono text-[10px] uppercase text-slate-400">
                Sem {s.semestre}
              </span>
              <span
                className={`block font-mono text-base font-bold tabular-nums mt-0.5 ${claseColorNota(
                  s.promedio,
                  ajustes.notaMinima
                )}`}
              >
                {formatearPromedio(s.promedio)}
              </span>
              <span className="block text-[10px] text-slate-400">
                {s.creditosConNota} cr
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Mejor/Peor materia, Materias en riesgo y Simulador de acumulado */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Mejor, Peor y En Riesgo */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-4 space-y-2 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4" />
                Mejor materia
              </div>
              {stats.mejor ? (
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                    {stats.mejor.nombre}
                  </p>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-500">
                      {stats.mejor.codigo} · Sem {stats.mejor.semestre}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${claseBadgeNota(
                        stats.mejor.nota,
                        ajustes.notaMinima
                      )}`}
                    >
                      {formatearNota(stats.mejor.nota)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Sin datos aún</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-4 space-y-2 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <TrendingDown className="h-4 w-4" />
                Menor calificación
              </div>
              {stats.peor ? (
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                    {stats.peor.nombre}
                  </p>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="font-mono text-xs text-slate-500">
                      {stats.peor.codigo} · Sem {stats.peor.semestre}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${claseBadgeNota(
                        stats.peor.nota,
                        ajustes.notaMinima
                      )}`}
                    >
                      {formatearNota(stats.peor.nota)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Sin datos aún</p>
              )}
            </div>
          </div>

          {/* Materias en riesgo */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                Materias en riesgo (necesitas &gt; 80)
              </h2>
              <span className="font-mono text-xs text-slate-400">
                {stats.enRiesgo.length}
              </span>
            </div>

            {stats.enRiesgo.length === 0 ? (
              <div className="flex items-center gap-2.5 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/20 px-3.5 py-3 text-xs text-emerald-700 dark:text-emerald-300">
                <BookOpen className="h-4 w-4 shrink-0" />
                Ninguna materia en curso está en zona de riesgo por ahora.
              </div>
            ) : (
              <ul className="space-y-2">
                {stats.enRiesgo.map((item) => (
                  <li
                    key={item.codigo}
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {item.nombre}
                      </p>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {item.codigo} · Acumulado: {formatearNota(item.acumulado)}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-lg bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 font-mono text-xs font-bold text-rose-600 dark:text-rose-300 tabular-nums">
                      {item.necesito > 100
                        ? 'No alcanza'
                        : `Nec. ${formatearNota(item.necesito)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Simulador de meta acumulada */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-5 space-y-4 shadow-sm">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calculator className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
              Simulador de acumulado
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ¿Qué promedio necesito este semestre para que mi acumulado llegue a mi meta?
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sim-meta"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Meta de acumulado
              </label>
              <input
                id="sim-meta"
                type="number"
                min={1}
                max={100}
                step={0.5}
                value={metaAcumulado}
                onChange={(e) => setMetaAcumulado(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="sim-creditos"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Créditos este semestre
              </label>
              <input
                id="sim-creditos"
                type="number"
                min={1}
                max={30}
                step={1}
                value={creditosSimSemestre}
                onChange={(e) => setCreditosSimSemestre(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F19] px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-4 text-center space-y-1">
            {promedioNecesarioSim === null ? (
              <p className="text-xs text-slate-400">
                Ingresa una meta y cantidad de créditos válida.
              </p>
            ) : promedioNecesarioSim > 100 ? (
              <>
                <span className="font-mono text-2xl font-bold text-rose-500 tabular-nums">
                  {promedioNecesarioSim.toFixed(1)}
                </span>
                <p className="text-xs text-rose-600 dark:text-rose-300">
                  No alcanza en un solo semestre (supera 100). Prueba con una meta más cercana.
                </p>
              </>
            ) : promedioNecesarioSim <= 0 ? (
              <>
                <span className="font-mono text-2xl font-bold text-emerald-500 tabular-nums">
                  0.0
                </span>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Tu acumulado actual ya supera holgadamente esa meta.
                </p>
              </>
            ) : (
              <>
                <span className="block text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Promedio necesario este semestre
                </span>
                <span
                  className={`block font-mono text-3xl font-bold tabular-nums ${claseColorNota(
                    promedioNecesarioSim,
                    ajustes.notaMinima
                  )}`}
                >
                  {promedioNecesarioSim.toFixed(1)}
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Con {stats.creditosConDefinitiva} créditos cursados + {creditosSimSemestre} nuevos.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
