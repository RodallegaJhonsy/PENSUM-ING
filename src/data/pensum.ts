import type { Materia, RequisitoDetallado } from '@/lib/types';

export const pensum = [
  // Semestre 1
  { codigo: "IS0111",  nombre: "Algoritmia", creditos: 3, semestre: 1, requisitos: [] },
  { codigo: "IS0102",  nombre: "Introducción a la Ingeniería de Sistemas", creditos: 2, semestre: 1, requisitos: [] },
  { codigo: "GE0106",  nombre: "Introducción al Contexto Universitario", creditos: 1, semestre: 1, requisitos: [] },
  { codigo: "IS0112",  nombre: "Lógica Matemática", creditos: 2, semestre: 1, requisitos: [] },
  { codigo: "GE0003A", nombre: "Matemática Básica", creditos: 3, semestre: 1, requisitos: [] },
  { codigo: "GE0105",  nombre: "Deportes I", creditos: 1, semestre: 1, requisitos: [] },
  { codigo: "DEL101",  nombre: "Español", creditos: 3, semestre: 1, requisitos: [] },
  // Semestre 2
  { codigo: "IS0201",  nombre: "Fundamentos de Investigación", creditos: 2, semestre: 2, requisitos: [] },
  { codigo: "IS0204",  nombre: "Álgebra Lineal", creditos: 4, semestre: 2, requisitos: ["IS0112"] },
  { codigo: "IS0209",  nombre: "Matemáticas para Ingeniería", creditos: 3, semestre: 2, requisitos: ["GE0003A"] },
  { codigo: "IS0207",  nombre: "Programación Orientada a Objetos", creditos: 3, semestre: 2, requisitos: ["IS0111"] },
  { codigo: "IS0208",  nombre: "Teoría de Sistemas", creditos: 2, semestre: 2, requisitos: ["IS0102"] },
  { codigo: "GE0102C", nombre: "Lectura y Composición Interactiva I", creditos: 2, semestre: 2, requisitos: ["DEL101"] },
  // Semestre 3
  { codigo: "GE0005",  nombre: "Cálculo Diferencial", creditos: 3, semestre: 3, requisitos: ["IS0209"] },
  { codigo: "IS0203",  nombre: "Física I", creditos: 3, semestre: 3, requisitos: ["IS0209"] },
  { codigo: "IS0311",  nombre: "Administración de Empresas", creditos: 2, semestre: 3, requisitos: [] },
  { codigo: "IS0312",  nombre: "Análisis de Sistemas", creditos: 2, semestre: 3, requisitos: ["IS0208"] },
  { codigo: "IS0309",  nombre: "Electiva Institucional I", creditos: 2, semestre: 3, requisitos: [] },
  { codigo: "IS0310",  nombre: "Estructuras de Datos", creditos: 3, semestre: 3, requisitos: ["IS0207"] },
  { codigo: "GE0103",  nombre: "Inglés I", creditos: 3, semestre: 3, requisitos: [] },
  { codigo: "GE0202C", nombre: "Lectura y Composición Interactiva II", creditos: 2, semestre: 3, requisitos: ["GE0102C"] },
  // Semestre 4
  { codigo: "IS0302",  nombre: "Contabilidad", creditos: 2, semestre: 4, requisitos: ["IS0311"] },
  { codigo: "GE0008",  nombre: "Cálculo Integral", creditos: 3, semestre: 4, requisitos: ["GE0005"] },
  { codigo: "IS0304",  nombre: "Física II", creditos: 3, semestre: 4, requisitos: ["IS0203"] },
  { codigo: "IS0404",  nombre: "Probabilidad y Estadística", creditos: 3, semestre: 4, requisitos: ["IS0209"] },
  { codigo: "IS0410",  nombre: "Bases de Datos", creditos: 3, semestre: 4, requisitos: ["IS0312"] },
  { codigo: "IS0411",  nombre: "Diseño de Sistemas", creditos: 2, semestre: 4, requisitos: ["IS0312"] },
  { codigo: "IS0412",  nombre: "Mercadeo", creditos: 2, semestre: 4, requisitos: ["IS0311"] },
  { codigo: "GE0203C", nombre: "Inglés II", creditos: 3, semestre: 4, requisitos: ["GE0103"] },
  // Semestre 5
  { codigo: "IS0403",  nombre: "Electrónica Digital", creditos: 3, semestre: 5, requisitos: ["IS0304"] },
  { codigo: "IS0606",  nombre: "Ingeniería del Software", creditos: 2, semestre: 5, requisitos: [] },
  { codigo: "IS0504",  nombre: "Investigación de Operaciones", creditos: 3, semestre: 5, requisitos: [] },
  { codigo: "IS0602",  nombre: "Matemáticas Discretas", creditos: 2, semestre: 5, requisitos: ["GE0008"] },
  { codigo: "IS0704",  nombre: "Sistemas Operativos", creditos: 3, semestre: 5, requisitos: [] },
  { codigo: "IS0509",  nombre: "Análisis Financiero", creditos: 2, semestre: 5, requisitos: ["IS0302"] },
  { codigo: "GE0303C", nombre: "Inglés III", creditos: 3, semestre: 5, requisitos: ["GE0203C"] },
  // Semestre 6
  { codigo: "IS0610",  nombre: "Análisis Numérico", creditos: 2, semestre: 6, requisitos: [] },
  { codigo: "IS0611",  nombre: "Arquitectura de Hardware", creditos: 3, semestre: 6, requisitos: ["IS0403"] },
  { codigo: "IS0405",  nombre: "Desarrollo Formal de Software", creditos: 3, semestre: 6, requisitos: ["IS0606"] },
  { codigo: "IS0701",  nombre: "Formulación de Proyectos", creditos: 2, semestre: 6, requisitos: ["IS0509"] },
  { codigo: "IS0613",  nombre: "Fundamentos de Redes", creditos: 3, semestre: 6, requisitos: ["IS0704"] },
  { codigo: "IS0604",  nombre: "Ingeniería de Procesos", creditos: 3, semestre: 6, requisitos: [] },
  { codigo: "GE0403C", nombre: "Inglés IV", creditos: 3, semestre: 6, requisitos: ["GE0303C"] },
  { codigo: "IS0612",  nombre: "Electiva Institucional II", creditos: 2, semestre: 6, requisitos: ["IS0309"] },
  // Semestre 7
  { codigo: "IS0710",  nombre: "Arquitectura de Software", creditos: 3, semestre: 7, requisitos: ["IS0606"] },
  { codigo: "IS0711",  nombre: "Electiva Profesional I", creditos: 2, semestre: 7, requisitos: [] },
  { codigo: "IS0601",  nombre: "Ingeniería Económica", creditos: 1, semestre: 7, requisitos: ["IS0509"] },
  { codigo: "IS0705",  nombre: "Laboratorio Tecnológico I", creditos: 1, semestre: 7, requisitos: [] },
  { codigo: "IS0712",  nombre: "Redes y Servicios", creditos: 3, semestre: 7, requisitos: ["IS0613"] },
  { codigo: "IS0801",  nombre: "Gestión de Proyectos", creditos: 2, semestre: 7, requisitos: ["IS0701"] },
  { codigo: "IS0802",  nombre: "Simulación Computacional", creditos: 3, semestre: 7, requisitos: ["IS0602"] },
  // Semestre 8
  { codigo: "IS0810",  nombre: "Electiva Profesional II", creditos: 2, semestre: 8, requisitos: ["IS0711"] },
  { codigo: "IS0702",  nombre: "Ingeniería Logística", creditos: 3, semestre: 8, requisitos: ["IS0504"] },
  { codigo: "IS0706",  nombre: "Inteligencia Artificial", creditos: 3, semestre: 8, requisitos: ["IS0802"] },
  { codigo: "IS0811",  nombre: "Seguridad Informática", creditos: 2, semestre: 8, requisitos: [] },
  { codigo: "IS0901",  nombre: "Gestión de Calidad", creditos: 2, semestre: 8, requisitos: [] },
  { codigo: "IS0805",  nombre: "Laboratorio Tecnológico II", creditos: 1, semestre: 8, requisitos: ["IS0705"] },
  { codigo: "IS0806",  nombre: "Seminario de Actualización I", creditos: 3, semestre: 8, requisitos: [] },
  // Semestre 9
  { codigo: "IS0910",  nombre: "Electiva Profesional III", creditos: 2, semestre: 9, requisitos: ["IS0810"] },
  { codigo: "IS0911",  nombre: "Ética y Constitución", creditos: 2, semestre: 9, requisitos: [] },
  { codigo: "IS0912",  nombre: "Gestión Tecnológica", creditos: 2, semestre: 9, requisitos: [] },
  { codigo: "IS1005",  nombre: "Proyecto de Grado", creditos: 4, semestre: 9, requisitos: [] },
  { codigo: "IS0904",  nombre: "Laboratorio Tecnológico III", creditos: 1, semestre: 9, requisitos: ["IS0805"] },
  { codigo: "IS1001",  nombre: "Negocios Internacionales", creditos: 2, semestre: 9, requisitos: [] },
  { codigo: "IS0903",  nombre: "Seminario de Actualización II", creditos: 3, semestre: 9, requisitos: ["IS0806"] },
] as const satisfies readonly Materia[];

export const TOTAL_MATERIAS = pensum.length;
export const TOTAL_CREDITOS = pensum.reduce((acc, m) => acc + m.creditos, 0);
export const SEMESTRES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const pensumPorCodigo: ReadonlyMap<string, Materia> = new Map(
  pensum.map((m) => [m.codigo, m])
);

export function normalizarRequisitos(materia: Materia): RequisitoDetallado[] {
  if (materia.requisitosDetallados && materia.requisitosDetallados.length > 0) {
    return [...materia.requisitosDetallados];
  }
  return materia.requisitos.map((codigo) => ({
    codigo,
    tipo: 'R' as const,
  }));
}
