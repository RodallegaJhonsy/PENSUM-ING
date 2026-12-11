import { useStore } from '@nanostores/react';
import {
  BarChart3,
  Calculator,
  GraduationCap,
  LayoutGrid,
  Settings,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import AnimatedNumber from '@/components/AnimatedNumber';
import SettingsModal from '@/components/SettingsModal';
import { claseColorNota } from '@/lib/ui';
import { $ajustes, $resumenCarrera } from '@/stores/progress';

interface HeaderProps {
  currentPath: '/' | '/calculadora' | '/estadisticas';
}

const NAV_ITEMS = [
  { href: '/', label: 'Pensum', Icon: LayoutGrid },
  { href: '/calculadora', label: 'Calculadora', Icon: Calculator },
  { href: '/estadisticas', label: 'Estadísticas', Icon: BarChart3 },
] as const;

export default function Header({ currentPath }: HeaderProps) {
  const resumen = useStore($resumenCarrera);
  const ajustes = useStore($ajustes);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  // Sincronizar cambios del tema del sistema si el usuario eligió 'system'
  useEffect(() => {
    if (ajustes.tema !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [ajustes.tema]);

  const avance = hydrated ? resumen.porcentajeAvance : 0;
  const creditos = hydrated ? resumen.creditosAprobados : 0;
  const promedio = hydrated ? resumen.promedioGeneral : null;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/85 dark:bg-[#0B0F19]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-[1680px] px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-3">
            {/* Marca */}
            <a
              href="/"
              className="flex items-center gap-2.5 group shrink-0"
              aria-label="Mi Pensum — Inicio"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-white shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                  Mi Pensum
                </span>
                <span className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400">
                  Ing. de Sistemas · RC 2018-2
                </span>
              </div>
            </a>

            {/* Navegación */}
            <nav aria-label="Navegación principal" className="flex items-center gap-1">
              {NAV_ITEMS.map(({ href, label, Icon }) => {
                const active = currentPath === href;
                return (
                  <a
                    key={href}
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="hidden md:inline">{label}</span>
                  </a>
                );
              })}
            </nav>

            {/* 3 KPIs clave + Ajustes */}
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="hidden lg:flex items-center gap-4 rounded-xl border border-slate-200/80 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#121826]/80 px-3.5 py-1.5">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Promedio
                  </span>
                  {promedio !== null ? (
                    <AnimatedNumber
                      value={promedio}
                      decimals={2}
                      className={`text-sm font-bold ${claseColorNota(promedio, ajustes.notaMinima)}`}
                    />
                  ) : (
                    <span className="font-mono text-sm font-semibold text-slate-400">—</span>
                  )}
                </div>

                <div className="h-4 w-px bg-slate-200 dark:bg-white/10" />

                <div className="flex items-baseline gap-1.5">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Créditos
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {creditos}
                    <span className="text-slate-400 dark:text-slate-500 font-normal">
                      /{resumen.totalCreditos}
                    </span>
                  </span>
                </div>

                <div className="h-4 w-px bg-slate-200 dark:bg-white/10" />

                <div className="flex items-baseline gap-1.5">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Avance
                  </span>
                  <AnimatedNumber
                    value={avance}
                    decimals={1}
                    suffix="%"
                    className="text-sm font-bold text-cyan-600 dark:text-cyan-400"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Abrir ajustes y datos"
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#121826] hover:bg-slate-100 dark:hover:bg-white/10 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors"
              >
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Ajustes</span>
              </button>
            </div>
          </div>
        </div>

        {/* Barra fina de progreso de la carrera */}
        <div
          className="h-[3px] w-full bg-slate-200/70 dark:bg-white/[0.05] overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(avance)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso total de la carrera"
        >
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-500 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, avance))}%` }}
          />
        </div>
      </header>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
