import { useStore } from '@nanostores/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Columns3,
  List,
  Lock,
  Search,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AnimatedNumber from '@/components/AnimatedNumber';
import CourseDetailModal from '@/components/CourseDetailModal';
import { pensum, pensumPorCodigo, SEMESTRES } from '@/data/pensum';
import { calcularNotas, calcularPromedio, formatearNota, formatearPromedio } from '@/lib/grades';
import type { EstadoDerivado, Materia } from '@/lib/types';
import { claseBadgeNota, claseColorNota, ESTILOS_ESTADO } from '@/lib/ui';
import {
  obtenerAristasRelacionadas,
  obtenerDefinitivaActual,
  obtenerDesbloqueadosCadena,
  obtenerPrerequisitosCadena,
  obtenerRequisitosFaltantes,
  obtenerUltimoIntento,
} from '@/lib/unlock';
import {
  $ajustes,
  $estados,
  $materiaActiva,
  $progreso,
  $recienDesbloqueadas,
  $resumenCarrera,
} from '@/stores/progress';

type VistaMode = 'columnas' | 'lista';
type FiltroEstado = 'todas' | EstadoDerivado;

interface SvgLine {
  key: string;
  d: string;
  direccion: 'prereq' | 'unlock';
}

function StatusIcon({
  estado,
  className = 'h-3.5 w-3.5',
}: {
  estado: EstadoDerivado;
  className?: string;
}) {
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

export default function PensumMap() {
  const progresoMapa = useStore($progreso);
  const estados = useStore($estados);
  const ajustes = useStore($ajustes);
  const resumen = useStore($resumenCarrera);
  const recienDesbloqueadas = useStore($recienDesbloqueadas);

  const [vista, setVista] = useState<VistaMode>('columnas');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todas');
  const [filtroSemestre, setFiltroSemestre] = useState<number | 'todos'>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [mobileSemestre, setMobileSemestre] = useState<number>(1);
  const [hydrated, setHydrated] = useState(false);

  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const colRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const [svgLines, setSvgLines] = useState<SvgLine[]>([]);
  const [svgSize, setSvgSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    setHydrated(true);
  }, []);

  // Contadores por estado
  const conteos = useMemo(() => {
    const c: Record<EstadoDerivado, number> = {
      aprobada: 0,
      cursando: 0,
      disponible: 0,
      bloqueada: 0,
      perdida: 0,
    };
    for (const m of pensum) {
      const st = estados[m.codigo] ?? 'disponible';
      c[st] += 1;
    }
    return c;
  }, [estados]);

  // Materias filtradas
  const materiasVisiblesSet = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const set = new Set<string>();
    for (const m of pensum) {
      const st = estados[m.codigo] ?? 'disponible';
      if (filtroEstado !== 'todas' && st !== filtroEstado) continue;
      if (filtroSemestre !== 'todos' && m.semestre !== filtroSemestre) continue;
      if (
        q &&
        !m.nombre.toLowerCase().includes(q) &&
        !m.codigo.toLowerCase().includes(q)
      ) {
        continue;
      }
      set.add(m.codigo);
    }
    return set;
  }, [busqueda, filtroEstado, filtroSemestre, estados]);

  const semestresAMostrar = useMemo(() => {
    if (filtroSemestre !== 'todos') return [filtroSemestre];
    return [...SEMESTRES];
  }, [filtroSemestre]);

  // Cadenas de prerequisitos y desbloqueos para la materia con hover
  const relacionActiva = useMemo(() => {
    if (!hoveredCode) return null;
    const prereqs = obtenerPrerequisitosCadena(hoveredCode);
    const unlocks = obtenerDesbloqueadosCadena(hoveredCode);
    const aristas = obtenerAristasRelacionadas(hoveredCode);
    return { prereqs, unlocks, aristas };
  }, [hoveredCode]);

  // Recalcular curvas SVG entre tarjetas conectadas
  const recomputeLines = useCallback(() => {
    if (vista !== 'columnas' || !hoveredCode || !relacionActiva || !gridContainerRef.current) {
      setSvgLines([]);
      return;
    }

    const container = gridContainerRef.current;
    const containerRect = container.getBoundingClientRect();
    setSvgSize({
      width: container.scrollWidth,
      height: container.scrollHeight,
    });

    const lines: SvgLine[] = [];
    for (const edge of relacionActiva.aristas) {
      const fromEl = cardRefs.current[edge.from];
      const toEl = cardRefs.current[edge.to];
      if (!fromEl || !toEl) continue;

      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();

      const x1 = fromRect.right - containerRect.left + container.scrollLeft;
      const y1 = fromRect.top + fromRect.height / 2 - containerRect.top + container.scrollTop;
      const x2 = toRect.left - containerRect.left + container.scrollLeft;
      const y2 = toRect.top + toRect.height / 2 - containerRect.top + container.scrollTop;

      const dx = Math.max(36, Math.abs(x2 - x1) * 0.48);
      const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

      lines.push({
        key: `${edge.from}->${edge.to}`,
        d,
        direccion: edge.direccion,
      });
    }
    setSvgLines(lines);
  }, [vista, hoveredCode, relacionActiva]);

  useLayoutEffect(() => {
    recomputeLines();
  }, [recomputeLines]);

  useEffect(() => {
    if (!hoveredCode || vista !== 'columnas') return;
    const onResize = () => recomputeLines();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [hoveredCode, vista, recomputeLines]);

  const scrollToSemestre = (sem: number) => {
    setMobileSemestre(sem);
    const el = colRefs.current[sem];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
    }
  };

  const renderCard = (materia: Materia, compactList = false, tooltipBelow = false) => {
    const estado: EstadoDerivado = hydrated
      ? (estados[materia.codigo] ?? 'disponible')
      : materia.requisitos.length === 0
        ? 'disponible'
        : 'bloqueada';
    const estilo = ESTILOS_ESTADO[estado];
    const progreso = hydrated ? progresoMapa[materia.codigo] : undefined;
    const definitiva = obtenerDefinitivaActual(progreso);
    const ultimoIntento = obtenerUltimoIntento(progreso);
    const calculoParcial =
      estado === 'cursando' && ultimoIntento && definitiva === null
        ? calcularNotas(ultimoIntento.cortes, ajustes.notaMinima)
        : null;

    const faltantes =
      estado === 'bloqueada' && hydrated
        ? obtenerRequisitosFaltantes(materia, progresoMapa, ajustes.notaMinima)
        : materia.requisitos;

    const isHovered = hoveredCode === materia.codigo;
    const isPrereq = relacionActiva?.prereqs.has(materia.codigo) ?? false;
    const isUnlock = relacionActiva?.unlocks.has(materia.codigo) ?? false;
    const isDimmed =
      relacionActiva !== null && !isHovered && !isPrereq && !isUnlock;
    const isJustUnlocked = recienDesbloqueadas.includes(materia.codigo);

    return (
      <button
        key={materia.codigo}
        ref={(el) => {
          cardRefs.current[materia.codigo] = el;
        }}
        type="button"
        onClick={() => $materiaActiva.set(materia.codigo)}
        onMouseEnter={() => setHoveredCode(materia.codigo)}
        onMouseLeave={() => setHoveredCode((curr) => (curr === materia.codigo ? null : curr))}
        onFocus={() => setHoveredCode(materia.codigo)}
        onBlur={() => setHoveredCode((curr) => (curr === materia.codigo ? null : curr))}
        aria-label={`${materia.nombre}, código ${materia.codigo}, ${materia.creditos} créditos, estado ${estilo.label}${
          definitiva !== null ? `, nota ${formatearNota(definitiva)}` : ''
        }`}
        className={`group relative w-full text-left rounded-2xl border bg-white dark:bg-[#121826] transition-all duration-200 focus:outline-none ${
          compactList ? 'p-3.5 flex items-center justify-between gap-4' : 'p-3.5 flex flex-col gap-2'
        } ${estilo.cardBorderClass} ${
          isJustUnlocked ? 'card-unlock-flash border-cyan-400' : ''
        } ${
          isHovered
            ? 'ring-2 ring-indigo-400/70 -translate-y-0.5 shadow-lg shadow-indigo-500/15 z-20'
            : isPrereq
              ? 'ring-2 ring-amber-400/70 shadow-md shadow-amber-500/15 z-20 opacity-100!'
              : isUnlock
                ? 'ring-2 ring-cyan-400/70 shadow-md shadow-cyan-500/15 z-20 opacity-100!'
                : isDimmed
                  ? 'opacity-25 scale-[0.99]'
                  : 'hover:-translate-y-0.5 hover:shadow-md dark:hover:shadow-black/30'
        }`}
      >
        {/* Etiqueta de relación al hacer hover */}
        {(isPrereq || isUnlock) && (
          <span
            className={`pointer-events-none absolute -top-2 right-3 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm ${
              isPrereq
                ? 'bg-amber-400 text-slate-950'
                : 'bg-cyan-400 text-slate-950'
            }`}
          >
            {isPrereq ? 'Prerequisito' : 'Desbloquea'}
          </span>
        )}

        <div className={compactList ? 'min-w-0 flex-1 space-y-1' : 'space-y-1.5'}>
          {/* Fila superior: código + créditos + ícono estado */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono text-[11px] font-semibold tracking-tight text-slate-500 dark:text-slate-400">
                {materia.codigo}
              </span>
              <span className="rounded-md bg-slate-100 dark:bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-400 tabular-nums">
                {materia.creditos} cr
              </span>
            </div>

            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${estilo.badgeClass}`}
            >
              <StatusIcon estado={estado} className="h-3 w-3" />
              <span>{estilo.label}</span>
            </span>
          </div>

          {/* Nombre de la materia */}
          <h3 className="text-[13px] font-semibold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition-colors line-clamp-2">
            {materia.nombre}
          </h3>

          {/* Info de bloqueo o avance parcial */}
          {estado === 'bloqueada' && faltantes.length > 0 && (
            <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              <Lock className="h-3 w-3 shrink-0 text-slate-400" />
              <span className="truncate">
                Req:{' '}
                {faltantes
                  .map((c) => pensumPorCodigo.get(c)?.nombre ?? c)
                  .join(', ')}
              </span>
            </p>
          )}

          {estado === 'cursando' && calculoParcial && calculoParcial.porcentajeEvaluado > 0 && (
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between text-[10px] text-indigo-600 dark:text-indigo-300 font-mono tabular-nums">
                <span>Acum: {formatearNota(calculoParcial.acumulado)}</span>
                <span>{calculoParcial.porcentajeEvaluado}% eval.</span>
              </div>
              <div className="h-1 w-full rounded-full bg-indigo-500/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-500 dark:bg-indigo-400"
                  style={{ width: `${Math.min(100, calculoParcial.porcentajeEvaluado)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Nota definitiva siempre visible con periodo */}
        {definitiva !== null && (
          <div
            className={
              compactList
                ? 'shrink-0 flex items-center gap-2'
                : 'flex items-center justify-between border-t border-slate-100 dark:border-white/[0.06] pt-2 mt-0.5'
            }
          >
            {!compactList && (
              <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                {ultimoIntento?.periodo ? `Per. ${ultimoIntento.periodo}` : 'Definitiva'}
              </span>
            )}
            <span
              className={`rounded-lg border px-2.5 py-0.5 font-mono text-sm font-bold tabular-nums shadow-xs ${claseBadgeNota(
                definitiva,
                ajustes.notaMinima
              )}`}
            >
              {formatearNota(definitiva)}
            </span>
          </div>
        )}

        {/* Tooltip flotante enriquecido al hacer hover / focus */}
        {isHovered && hydrated && (
          <div
            role="tooltip"
            className={`pointer-events-none hidden sm:block absolute left-1/2 -translate-x-1/2 ${
              tooltipBelow ? 'top-[calc(100%+10px)]' : 'bottom-[calc(100%+10px)]'
            } z-40 w-64 rounded-2xl border border-slate-200 dark:border-white/15 bg-white/95 dark:bg-[#0B0F19]/95 p-3.5 shadow-2xl shadow-black/30 backdrop-blur-xl text-left`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="font-mono text-[10px] font-semibold text-indigo-500 dark:text-indigo-400">
                  {materia.codigo} · Sem {materia.semestre} · {materia.creditos} cr
                </span>
                <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
                  {materia.nombre}
                </p>
              </div>
              {definitiva !== null && (
                <span
                  className={`shrink-0 font-mono text-lg font-extrabold tabular-nums leading-none ${claseColorNota(
                    definitiva,
                    ajustes.notaMinima
                  )}`}
                >
                  {formatearNota(definitiva)}
                </span>
              )}
            </div>

            {/* Barra de nota cuando tiene definitiva */}
            {definitiva !== null && (
              <div className="mt-2.5 space-y-1">
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      definitiva >= ajustes.notaMinima + (100 - ajustes.notaMinima) * 0.5
                        ? 'bg-emerald-400'
                        : definitiva >= ajustes.notaMinima
                          ? 'bg-amber-400'
                          : 'bg-rose-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, definitiva))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                  <span>{estilo.label}</span>
                  <span className="font-mono">
                    {ultimoIntento?.periodo ? `Periodo ${ultimoIntento.periodo}` : 'Registrada'}
                  </span>
                </div>
              </div>
            )}

            {/* Detalle en hover si está cursando */}
            {estado === 'cursando' && calculoParcial && (
              <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Acumulado</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {formatearNota(calculoParcial.acumulado)} ({calculoParcial.porcentajeEvaluado}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Necesitas</span>
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                    {calculoParcial.estadoMeta === 'alcanzada'
                      ? 'Ya pasaste'
                      : calculoParcial.estadoMeta === 'imposible'
                        ? 'No alcanza'
                        : formatearNota(calculoParcial.necesito)}
                  </span>
                </div>
              </div>
            )}

            {/* Detalle en hover si está bloqueada */}
            {estado === 'bloqueada' && faltantes.length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-white/10 text-[11px] text-amber-600 dark:text-amber-300">
                Falta aprobar:{' '}
                {faltantes
                  .map((c) => pensumPorCodigo.get(c)?.nombre ?? c)
                  .join(', ')}
              </div>
            )}

            {/* Resumen de cadena */}
            {relacionActiva && (relacionActiva.prereqs.size > 0 || relacionActiva.unlocks.size > 0) && (
              <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                <span>Prereq: {relacionActiva.prereqs.size}</span>
                <span>Desbloquea: {relacionActiva.unlocks.size}</span>
                <span className="text-indigo-500 dark:text-indigo-400 font-medium">Clic para editar</span>
              </div>
            )}
          </div>
        )}
      </button>
    );
  };

  const filtrosActivos =
    filtroEstado !== 'todas' || filtroSemestre !== 'todos' || busqueda.trim() !== '';

  return (
    <div className="mx-auto max-w-[1680px] px-4 sm:px-6 py-5 space-y-5">
      {/* Barra superior de progreso de carrera */}
      <section
        aria-label="Resumen de progreso de la carrera"
        className="rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#121826] p-4 sm:p-5 shadow-sm"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                Mapa del Pensum
              </h1>
              <span className="rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                Plan RC 2018-2
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Pasa el cursor sobre una materia para ver sus prerequisitos y lo que desbloquea. Haz clic para registrar tus notas.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.06] bg-slate-50 dark:bg-[#0B0F19] px-3 py-2">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Créditos
              </span>
              <span className="font-mono text-base sm:text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {hydrated ? resumen.creditosAprobados : 0}
                <span className="text-xs font-normal text-slate-400">
                  /{resumen.totalCreditos}
                </span>
              </span>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.06] bg-slate-50 dark:bg-[#0B0F19] px-3 py-2">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Materias
              </span>
              <span className="font-mono text-base sm:text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {hydrated ? resumen.materiasAprobadas : 0}
                <span className="text-xs font-normal text-slate-400">
                  /{resumen.totalMaterias}
                </span>
              </span>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.06] bg-slate-50 dark:bg-[#0B0F19] px-3 py-2">
              <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Avance
              </span>
              <AnimatedNumber
                value={hydrated ? resumen.porcentajeAvance : 0}
                decimals={1}
                suffix="%"
                className="text-base sm:text-lg font-bold text-cyan-600 dark:text-cyan-400"
              />
            </div>
          </div>
        </div>

        {/* Barra visual de avance */}
        <div className="mt-4 h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-500"
            style={{
              width: `${Math.min(100, hydrated ? resumen.porcentajeAvance : 0)}%`,
            }}
          />
        </div>
      </section>

      {/* Controles: Búsqueda, Filtros y Toggle de Vista */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Chips de estado */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'todas', label: 'Todas', count: pensum.length },
              { id: 'aprobada', label: 'Aprobadas', count: hydrated ? conteos.aprobada : 0 },
              { id: 'cursando', label: 'Cursando', count: hydrated ? conteos.cursando : 0 },
              { id: 'disponible', label: 'Disponibles', count: hydrated ? conteos.disponible : 0 },
              { id: 'bloqueada', label: 'Bloqueadas', count: hydrated ? conteos.bloqueada : 0 },
              { id: 'perdida', label: 'Perdidas', count: hydrated ? conteos.perdida : 0 },
            ] as const
          ).map((chip) => {
            const active = filtroEstado === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFiltroEstado(chip.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121826] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                {chip.id !== 'todas' && (
                  <span
                    className={`h-2 w-2 rounded-full ${ESTILOS_ESTADO[chip.id].dotClass}`}
                  />
                )}
                <span>{chip.label}</span>
                <span className="font-mono text-[11px] opacity-70 tabular-nums">
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Buscador, Semestre y Toggle Vista */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar materia o código..."
              aria-label="Buscar materia por nombre o código"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121826] pl-9 pr-8 py-1.5 text-sm placeholder:text-slate-400"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={filtroSemestre}
            onChange={(e) =>
              setFiltroSemestre(
                e.target.value === 'todos' ? 'todos' : Number(e.target.value)
              )
            }
            aria-label="Filtrar por semestre"
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121826] px-3 py-1.5 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="todos">Todos los semestres</option>
            {SEMESTRES.map((s) => (
              <option key={s} value={s}>
                Semestre {s}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Modo de visualización"
            className="inline-flex rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121826] p-0.5"
          >
            <button
              type="button"
              onClick={() => setVista('columnas')}
              aria-pressed={vista === 'columnas'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                vista === 'columnas'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Columnas</span>
            </button>
            <button
              type="button"
              onClick={() => setVista('lista')}
              aria-pressed={vista === 'lista'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                vista === 'lista'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lista</span>
            </button>
          </div>

          {filtrosActivos && (
            <button
              type="button"
              onClick={() => {
                setFiltroEstado('todas');
                setFiltroSemestre('todos');
                setBusqueda('');
              }}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline px-1"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </section>

      {/* Tabs rápidas 1–9 en móvil para el carrusel de columnas */}
      {vista === 'columnas' && filtroSemestre === 'todos' && (
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
          {SEMESTRES.map((sem) => (
            <button
              key={sem}
              type="button"
              onClick={() => scrollToSemestre(sem)}
              className={`shrink-0 rounded-xl px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                mobileSemestre === sem
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121826] text-slate-600 dark:text-slate-300'
              }`}
            >
              S{sem}
            </button>
          ))}
        </div>
      )}

      {/* Vista Columnas (1 → 9) con overlay SVG de dependencias */}
      {vista === 'columnas' ? (
        <div
          ref={gridContainerRef}
          className="relative overflow-x-auto pb-4 snap-x snap-mandatory md:snap-none"
        >
          {/* Capa SVG de líneas Bézier */}
          {svgLines.length > 0 && (
            <svg
              aria-hidden="true"
              width={svgSize.width}
              height={svgSize.height}
              className="pointer-events-none absolute inset-0 z-10 overflow-visible"
            >
              <defs>
                <marker
                  id="arrow-prereq"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
                </marker>
                <marker
                  id="arrow-unlock"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
                </marker>
              </defs>
              {svgLines.map((line) => (
                <path
                  key={line.key}
                  d={line.d}
                  fill="none"
                  stroke={line.direccion === 'prereq' ? '#fbbf24' : '#22d3ee'}
                  strokeWidth={2.25}
                  strokeOpacity={0.85}
                  strokeDasharray={line.direccion === 'prereq' ? '6 4' : undefined}
                  markerEnd={
                    line.direccion === 'prereq'
                      ? 'url(#arrow-prereq)'
                      : 'url(#arrow-unlock)'
                  }
                />
              ))}
            </svg>
          )}

          <div className="flex gap-4 min-w-max">
            {semestresAMostrar.map((sem) => {
              const materiasSem = pensum.filter(
                (m) => m.semestre === sem && materiasVisiblesSet.has(m.codigo)
              );
              const totalCreditosSem = pensum
                .filter((m) => m.semestre === sem)
                .reduce((acc, m) => acc + m.creditos, 0);
              const aprobadasSem = hydrated
                ? pensum.filter(
                    (m) => m.semestre === sem && estados[m.codigo] === 'aprobada'
                  ).length
                : 0;
              const totalSem = pensum.filter((m) => m.semestre === sem).length;
              const promedioSem = hydrated
                ? calcularPromedio(
                    pensum
                      .filter((m) => m.semestre === sem)
                      .flatMap((m) => {
                        const d = obtenerDefinitivaActual(progresoMapa[m.codigo]);
                        return d !== null ? [{ nota: d, creditos: m.creditos as number }] : [];
                      }),
                    ajustes.tipoPromedio
                  )
                : null;

              return (
                <div
                  key={sem}
                  ref={(el) => {
                    colRefs.current[sem] = el;
                  }}
                  className="snap-start w-[82vw] sm:w-[250px] shrink-0 flex flex-col gap-3"
                >
                  {/* Encabezado de columna */}
                  <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-100/80 dark:bg-[#121826]/90 px-3.5 py-2.5">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                        Semestre {sem}
                      </h2>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {totalCreditosSem} cr
                        {promedioSem !== null && (
                          <>
                            {' · '}
                            <strong className={claseColorNota(promedioSem, ajustes.notaMinima)}>
                              Prom {formatearPromedio(promedioSem)}
                            </strong>
                          </>
                        )}
                      </span>
                    </div>
                    <span className="rounded-lg bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-white/[0.08] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                      {aprobadasSem}/{totalSem}
                    </span>
                  </div>

                  {/* Tarjetas del semestre */}
                  <div className="flex flex-col gap-2.5">
                    {materiasSem.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/10 p-4 text-center text-xs text-slate-400">
                        Sin coincidencias
                      </div>
                    ) : (
                      materiasSem.map((m, i) => renderCard(m, false, i === 0))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Vista Lista agrupada por semestre */
        <div className="space-y-6">
          {semestresAMostrar.map((sem) => {
            const materiasSem = pensum.filter(
              (m) => m.semestre === sem && materiasVisiblesSet.has(m.codigo)
            );
            if (materiasSem.length === 0) return null;
            const totalCreditosSem = pensum
              .filter((m) => m.semestre === sem)
              .reduce((acc, m) => acc + m.creditos, 0);

            return (
              <section key={sem} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/[0.08] pb-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Semestre {sem}
                  </h2>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {materiasSem.length} materias · {totalCreditosSem} créditos
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {materiasSem.map((m) => renderCard(m, true))}
                </div>
              </section>
            );
          })}

          {materiasVisiblesSet.size === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/10 py-12 text-center space-y-2">
              <Sparkles className="h-6 w-6 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No se encontraron materias con esos filtros.
              </p>
            </div>
          )}
        </div>
      )}

      <CourseDetailModal />
    </div>
  );
}
