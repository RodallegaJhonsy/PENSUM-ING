import { describe, expect, it } from 'vitest';
import { crearProgresoInicial, NOTAS_REGISTRO_ACADEMICO } from '@/data/initialProgress';
import { pensum, SEMESTRES, TOTAL_CREDITOS, TOTAL_MATERIAS } from '@/data/pensum';
import { calcularPromedio, crearCortesVacios } from '@/lib/grades';
import type { ProgresoMateria } from '@/lib/types';
import {
  calcularEstadoMateria,
  calcularTodosLosEstados,
  detectarNuevosDesbloqueos,
  obtenerDesbloqueadosCadena,
  obtenerPrerequisitosCadena,
  obtenerRequisitosFaltantes,
} from '@/lib/unlock';

function progresoAprobado(codigo: string, nota = 80): ProgresoMateria {
  return {
    codigo,
    estado: 'cursada',
    intentos: [
      {
        id: `int-${codigo}`,
        periodo: '2026-1',
        cortes: crearCortesVacios(),
        definitivaDirecta: nota,
      },
    ],
  };
}

describe('pensum.ts — integridad de datos RC 2018-2', () => {
  it('Contiene exactamente 65 materias y 158 créditos totales', () => {
    expect(TOTAL_MATERIAS).toBe(65);
    expect(TOTAL_CREDITOS).toBe(158);
  });

  it('Tiene los créditos exactos por semestre: 15, 16, 20, 21, 18, 21, 15, 16 y 16', () => {
    const esperados = [15, 16, 20, 21, 18, 21, 15, 16, 16];
    const porSemestre = SEMESTRES.map((sem) =>
      pensum
        .filter((m) => m.semestre === sem)
        .reduce((acc, m) => acc + m.creditos, 0)
    );
    expect(porSemestre).toEqual(esperados);
  });

  it('Todos los prerequisitos referencian códigos válidos del pensum', () => {
    const codigos = new Set(pensum.map((m) => m.codigo));
    for (const m of pensum) {
      for (const req of m.requisitos) {
        expect(codigos.has(req)).toBe(true);
      }
    }
  });
});

describe('unlock.ts — prerequisitos y desbloqueo', () => {
  it('Sin progreso: materias sin prerequisitos están disponibles y con prerequisitos bloqueadas', () => {
    const estados = calcularTodosLosEstados(pensum, {}, 60);
    expect(estados['IS0111']).toBe('disponible'); // Algoritmia (sin req)
    expect(estados['IS0207']).toBe('bloqueada'); // POO (req IS0111)
    expect(estados['IS0310']).toBe('bloqueada'); // Estructuras de Datos (req IS0207)
  });

  it('Aprobar Algoritmia desbloquea POO y detecta el nuevo desbloqueo', () => {
    const antes = calcularTodosLosEstados(pensum, {}, 60);
    const progreso: Record<string, ProgresoMateria> = {
      IS0111: progresoAprobado('IS0111', 75),
    };
    const despues = calcularTodosLosEstados(pensum, progreso, 60);

    expect(despues['IS0111']).toBe('aprobada');
    expect(despues['IS0207']).toBe('disponible');
    expect(despues['IS0310']).toBe('bloqueada');

    const nuevos = detectarNuevosDesbloqueos(antes, despues);
    expect(nuevos.map((m) => m.codigo)).toEqual(['IS0207']);
  });

  it('Una materia perdida no desbloquea dependientes y conserva estado perdida', () => {
    const progreso: Record<string, ProgresoMateria> = {
      IS0111: progresoAprobado('IS0111', 45),
    };
    const estados = calcularTodosLosEstados(pensum, progreso, 60);
    expect(estados['IS0111']).toBe('perdida');
    expect(estados['IS0207']).toBe('bloqueada');
  });

  it('Si se repite una materia perdida y se aprueba en el segundo intento, queda aprobada', () => {
    const progreso: Record<string, ProgresoMateria> = {
      IS0111: {
        codigo: 'IS0111',
        estado: 'cursada',
        intentos: [
          {
            id: 'i1',
            periodo: '2025-2',
            cortes: crearCortesVacios(),
            definitivaDirecta: 48,
          },
          {
            id: 'i2',
            periodo: '2026-1',
            cortes: crearCortesVacios(),
            definitivaDirecta: 76,
          },
        ],
      },
    };
    const mat = pensum.find((m) => m.codigo === 'IS0111')!;
    expect(calcularEstadoMateria(mat, progreso, 60)).toBe('aprobada');
    expect(obtenerRequisitosFaltantes(pensum.find((m) => m.codigo === 'IS0207')!, progreso, 60)).toEqual([]);
  });

  it('Calcula cadenas completas de prerequisitos y desbloqueos', () => {
    // GE0003A -> IS0209 -> GE0005 -> GE0008 -> IS0602 -> IS0802 -> IS0706 (Inteligencia Artificial)
    const prereqsIA = obtenerPrerequisitosCadena('IS0706');
    expect(prereqsIA.has('IS0802')).toBe(true);
    expect(prereqsIA.has('IS0602')).toBe(true);
    expect(prereqsIA.has('GE0008')).toBe(true);
    expect(prereqsIA.has('GE0005')).toBe(true);
    expect(prereqsIA.has('IS0209')).toBe(true);
    expect(prereqsIA.has('GE0003A')).toBe(true);

    const desbloqueosAlg = obtenerDesbloqueadosCadena('IS0111');
    expect(desbloqueosAlg.has('IS0207')).toBe(true);
    expect(desbloqueosAlg.has('IS0310')).toBe(true);
  });

  it('El registro académico inicial carga exactamente 36 materias y 90 créditos aprobados (Sem. 1–5)', () => {
    const progreso = crearProgresoInicial();
    const estados = calcularTodosLosEstados(pensum, progreso, 60);
    const aprobadas = pensum.filter((m) => estados[m.codigo] === 'aprobada');
    const creditosAprobados = aprobadas.reduce((acc, m) => acc + m.creditos, 0);

    expect(NOTAS_REGISTRO_ACADEMICO.length).toBe(36);
    expect(aprobadas.length).toBe(36);
    expect(creditosAprobados).toBe(90);
    // Semestre 6 completo queda marcado como cursando (2026-2)
    expect(estados['IS0611']).toBe('cursando'); // Arquitectura de Hardware
    expect(estados['IS0405']).toBe('cursando'); // Desarrollo Formal de Software
    expect(estados['IS0613']).toBe('cursando'); // Fundamentos de Redes
    // Materias del Semestre 7 sin requisito pendiente quedan disponibles
    expect(estados['IS0710']).toBe('disponible'); // Arquitectura de Software (req IS0606 aprobado)
    expect(estados['IS0601']).toBe('disponible'); // Ingeniería Económica (req IS0509 aprobado)

    // Verificar promedio acumulado oficial Academusoft: 77.16
    const entradas = NOTAS_REGISTRO_ACADEMICO.map((n) => ({
      nota: n.nota,
      creditos: pensum.find((m) => m.codigo === n.codigo)!.creditos,
    }));
    expect(calcularPromedio(entradas, 'simple')).toBe(77.16);
  });
});
