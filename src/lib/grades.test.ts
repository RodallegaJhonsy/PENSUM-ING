import { describe, expect, it } from 'vitest';
import {
  calcularNotas,
  calcularPromedioNecesarioSemestre,
  calcularPromedioPonderado,
  clasificarNota,
  crearCortesVacios,
  crearItem,
  redondear1Decimal,
  validarPesosCortes,
  validarPorcentajesCorte,
} from '@/lib/grades';
import type { Corte } from '@/lib/types';

describe('grades.ts — cálculos de notas y ejemplos 3.3', () => {
  it('Ejemplo 1: Corte 1 = 60 y Corte 2 = 60 sin ítems internos → acumulado 36, peso restante 0.40, necesito 60', () => {
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('Corte 1', 100, 60)] },
      { peso: 30, items: [crearItem('Corte 2', 100, 60)] },
      { peso: 40, items: [] },
    ];

    const res = calcularNotas(cortes, 60);
    expect(redondear1Decimal(res.acumulado)).toBe(36);
    expect(res.pesoRestante).toBeCloseTo(0.4, 5);
    expect(redondear1Decimal(res.necesito)).toBe(60);
    expect(res.estadoMeta).toBe('posible');
    expect(res.definitiva).toBeNull();
  });

  it('Ejemplo 2: Corte 1 = 50, Corte 2 = 64 → acumulado 34.2, necesito 64.5 en Corte 3', () => {
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('Corte 1', 100, 50)] },
      { peso: 30, items: [crearItem('Corte 2', 100, 64)] },
      { peso: 40, items: [] },
    ];

    const res = calcularNotas(cortes, 60);
    expect(redondear1Decimal(res.acumulado)).toBe(34.2);
    expect(redondear1Decimal(res.necesito)).toBe(64.5);
    expect(res.estadoMeta).toBe('posible');
  });

  it('Ejemplo 3: Corte 1 (80@40% + 60@60% = 68), Corte 2 (56@50% + 72@50% = 64) → acumulado 39.6, necesito 51', () => {
    const cortes: [Corte, Corte, Corte] = [
      {
        peso: 30,
        items: [crearItem('Taller', 40, 80), crearItem('Parcial', 60, 60)],
      },
      {
        peso: 30,
        items: [crearItem('Quiz', 50, 56), crearItem('Parcial', 50, 72)],
      },
      { peso: 40, items: [] },
    ];

    const res = calcularNotas(cortes, 60);
    expect(redondear1Decimal(res.cortes[0].notaActual!)).toBe(68);
    expect(redondear1Decimal(res.cortes[1].notaActual!)).toBe(64);
    expect(redondear1Decimal(res.acumulado)).toBe(39.6);
    expect(redondear1Decimal(res.necesito)).toBe(51);
    expect(res.estadoMeta).toBe('posible');
  });

  it('Ejemplo 4: Corte 1 = 80, Corte 2 con 60@50% y 50% pendiente, Corte 3 pendiente → acumulado 33, peso restante 0.55, necesito 49.1', () => {
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('Parcial', 100, 80)] },
      {
        peso: 30,
        items: [crearItem('Quiz', 50, 60), crearItem('Parcial', 50, null)],
      },
      { peso: 40, items: [] },
    ];

    const res = calcularNotas(cortes, 60);
    expect(redondear1Decimal(res.acumulado)).toBe(33);
    expect(res.pesoRestante).toBeCloseTo(0.55, 5);
    expect(redondear1Decimal(res.necesito)).toBe(49.1);
    expect(res.estadoMeta).toBe('posible');
  });

  it('Ejemplo 5: Corte 1 = 20, Corte 2 = 20 → acumulado 12, necesito 120 (imposible), máxima posible 52', () => {
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('Parcial', 100, 20)] },
      { peso: 30, items: [crearItem('Parcial', 100, 20)] },
      { peso: 40, items: [] },
    ];

    const res = calcularNotas(cortes, 60);
    expect(redondear1Decimal(res.acumulado)).toBe(12);
    expect(redondear1Decimal(res.necesito)).toBe(120);
    expect(res.estadoMeta).toBe('imposible');
    expect(redondear1Decimal(res.maximaPosible)).toBe(52);
  });

  it('Detecta cuando ya pasó aunque saque 0 en lo que falta', () => {
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('C1', 100, 100)] },
      { peso: 30, items: [crearItem('C2', 100, 100)] },
      { peso: 40, items: [] },
    ];
    const res = calcularNotas(cortes, 60);
    expect(res.acumulado).toBeCloseTo(60, 5);
    expect(res.estadoMeta).toBe('alcanzada');
    expect(res.necesito).toBeLessThanOrEqual(0);
  });

  it('Calcula definitiva exacta cuando el 100% está evaluado', () => {
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('C1', 100, 70)] },
      { peso: 30, items: [crearItem('C2', 100, 80)] },
      { peso: 40, items: [crearItem('C3', 100, 75)] },
    ];
    const res = calcularNotas(cortes, 60);
    // 21 + 24 + 30 = 75
    expect(res.definitiva).toBe(75);
    expect(res.porcentajeEvaluado).toBe(100);
    expect(res.porcentajeRestante).toBe(0);
  });

  it('Soporta simulación en modo "qué pasa si" sin mutar los cortes', () => {
    const itemPendiente = crearItem('Parcial Final', 100, null, 'p-final');
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('C1', 100, 60)] },
      { peso: 30, items: [crearItem('C2', 100, 60)] },
      { peso: 40, items: [itemPendiente] },
    ];
    const res = calcularNotas(cortes, 60, { simulacion: { 'p-final': 80 } });
    // 18 + 18 + 32 = 68
    expect(res.definitiva).toBe(68);
    expect(itemPendiente.nota).toBeNull();
  });

  it('Calcula escenarios 40, 60, 80, 100 correctamente', () => {
    const cortes: [Corte, Corte, Corte] = [
      { peso: 30, items: [crearItem('C1', 100, 50)] },
      { peso: 30, items: [crearItem('C2', 100, 64)] },
      { peso: 40, items: [] },
    ];
    const res = calcularNotas(cortes, 60);
    // acumulado 34.2, pesoRestante 0.4
    expect(res.escenarios).toEqual([
      { notaEnRestante: 40, definitiva: 50.2 },
      { notaEnRestante: 60, definitiva: 58.2 },
      { notaEnRestante: 80, definitiva: 66.2 },
      { notaEnRestante: 100, definitiva: 74.2 },
    ]);
  });

  it('Valida pesos de cortes y porcentajes dentro de cada corte', () => {
    expect(validarPesosCortes(crearCortesVacios([30, 30, 40])).valido).toBe(true);
    expect(validarPesosCortes(crearCortesVacios([30, 30, 30])).valido).toBe(false);
    expect(
      validarPorcentajesCorte({
        peso: 30,
        items: [crearItem('A', 40), crearItem('B', 60)],
      }).valido
    ).toBe(true);
    expect(
      validarPorcentajesCorte({
        peso: 30,
        items: [crearItem('A', 40), crearItem('B', 50)],
      }).valido
    ).toBe(false);
  });

  it('Calcula promedio ponderado por créditos y simulador de semestre', () => {
    const prom = calcularPromedioPonderado([
      { nota: 80, creditos: 3 },
      { nota: 60, creditos: 2 },
    ]);
    // (240 + 120) / 5 = 72
    expect(prom).toBe(72);

    // Con promedio 72 en 20 créditos, cursando 15 créditos, meta 75:
    // (75 * 35 - 72 * 20) / 15 = (2625 - 1440) / 15 = 1185 / 15 = 79
    expect(calcularPromedioNecesarioSemestre(72, 20, 15, 75)).toBe(79);
  });

  it('Clasifica notas según nota mínima configurable', () => {
    expect(clasificarNota(59.9, 60)).toBe('baja');
    expect(clasificarNota(60, 60)).toBe('media');
    expect(clasificarNota(79.9, 60)).toBe('media');
    expect(clasificarNota(80, 60)).toBe('alta');

    // Con nota mínima 70: umbral alta = 70 + 30*0.5 = 85
    expect(clasificarNota(69, 70)).toBe('baja');
    expect(clasificarNota(80, 70)).toBe('media');
    expect(clasificarNota(85, 70)).toBe('alta');
  });
});
