import { describe, it, expect } from 'vitest';
import { inicioDoDiaBrasil } from '@/regras/dia';

describe('inicioDoDiaBrasil', () => {
  it('às 10h de Brasília o dia começou às 03:00 UTC do mesmo dia', () => {
    expect(inicioDoDiaBrasil(new Date('2026-12-16T13:00:00Z')).toISOString()).toBe('2026-12-16T03:00:00.000Z');
  });
  it('às 01h de Brasília (04:00 UTC) ainda é o mesmo dia de Brasília', () => {
    expect(inicioDoDiaBrasil(new Date('2026-12-17T04:00:00Z')).toISOString()).toBe('2026-12-17T03:00:00.000Z');
  });
  it('às 23h de Brasília (02:00 UTC do dia seguinte) o dia ainda é o anterior', () => {
    expect(inicioDoDiaBrasil(new Date('2026-12-17T02:00:00Z')).toISOString()).toBe('2026-12-16T03:00:00.000Z');
  });
});
