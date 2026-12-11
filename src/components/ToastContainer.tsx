import { useStore } from '@nanostores/react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, Sparkles, X, AlertTriangle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { $confettiTrigger, $toasts, cerrarToast } from '@/stores/progress';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  rotation: number;
  vRot: number;
}

export default function ToastContainer() {
  const toasts = useStore($toasts);
  const confettiTrigger = useStore($confettiTrigger);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (confettiTrigger === 0) return;
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#34d399', '#22d3ee', '#818cf8', '#fbbf24', '#f472b6'];
    const particles: Particle[] = Array.from({ length: 42 }, () => ({
      x: canvas.width * (0.35 + Math.random() * 0.3),
      y: canvas.height * 0.25,
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 7 - 2,
      size: 4 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)]!,
      alpha: 1,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.2,
    }));

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.rotation += p.vRot;
        p.alpha -= 0.015;
        if (p.alpha > 0) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
      }
      if (alive) {
        rafId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [confettiTrigger]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50"
      />
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-md ${
                toast.tipo === 'unlock'
                  ? 'bg-slate-900/95 dark:bg-[#121826]/95 border-cyan-400/40 text-slate-100 shadow-cyan-500/15'
                  : toast.tipo === 'success'
                    ? 'bg-slate-900/95 dark:bg-[#121826]/95 border-emerald-400/35 text-slate-100'
                    : toast.tipo === 'warning'
                      ? 'bg-slate-900/95 dark:bg-[#121826]/95 border-amber-400/35 text-slate-100'
                      : 'bg-slate-900/95 dark:bg-[#121826]/95 border-white/10 text-slate-100'
              }`}
            >
              <span className="mt-0.5 shrink-0">
                {toast.tipo === 'unlock' && <Sparkles className="h-4 w-4 text-cyan-400" />}
                {toast.tipo === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                {toast.tipo === 'warning' && <AlertTriangle className="h-4 w-4 text-amber-400" />}
                {toast.tipo === 'info' && <Info className="h-4 w-4 text-indigo-400" />}
              </span>
              <p className="text-sm leading-snug flex-1">{toast.texto}</p>
              <button
                type="button"
                onClick={() => cerrarToast(toast.id)}
                aria-label="Cerrar notificación"
                className="text-slate-400 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
