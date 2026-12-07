import { describe, expect, it } from 'vitest';
import {
  evaluateBillingTransition,
  formatCentsPtBr,
  getPlanPriceCents,
  isPaymentMethodAllowed,
  resolveEffectiveBillingStatus,
} from './subscription';

describe('billing subscription domain', () => {
  it('computes integer cent prices and formats pt-BR currency', () => {
    expect(getPlanPriceCents('starter', 'monthly')).toBe(9900);
    expect(getPlanPriceCents('pro', 'yearly')).toBe(199000);
    expect(formatCentsPtBr(9900)).toBe('R$ 99,00');
  });

  it('gates pix_automatic behind configurable flag', () => {
    expect(isPaymentMethodAllowed('pix', false)).toBe(true);
    expect(isPaymentMethodAllowed('boleto', false)).toBe(true);
    expect(isPaymentMethodAllowed('credit_card', false)).toBe(true);
    expect(isPaymentMethodAllowed('pix_automatic', false)).toBe(false);
    expect(isPaymentMethodAllowed('pix_automatic', true)).toBe(true);
  });

  it('transitions active -> past_due (within grace) -> read_only (after grace)', () => {
    const day0 = new Date('2026-12-01T12:00:00Z');
    const overdue = evaluateBillingTransition({
      eventType: 'PAYMENT_OVERDUE',
      now: day0,
      graceDays: 7,
      currentGraceUntil: null,
    });
    expect(overdue.nextStatus).toBe('past_due');
    expect(overdue.graceUntil?.toISOString()).toBe('2026-12-08T12:00:00.000Z');

    // Dia 5 ainda está na carência
    const day5 = new Date('2026-12-06T12:00:00Z');
    expect(
      resolveEffectiveBillingStatus({
        status: 'past_due',
        graceUntil: overdue.graceUntil,
        now: day5,
      }),
    ).toBe('past_due');

    // Dia 8 passou da carência -> read_only
    const day8 = new Date('2026-12-09T12:00:00Z');
    const afterGrace = evaluateBillingTransition({
      eventType: 'PAYMENT_OVERDUE',
      now: day8,
      graceDays: 7,
      currentGraceUntil: overdue.graceUntil,
    });
    expect(afterGrace.nextStatus).toBe('read_only');
    expect(
      resolveEffectiveBillingStatus({
        status: 'past_due',
        graceUntil: overdue.graceUntil,
        now: day8,
      }),
    ).toBe('read_only');

    // Pagamento confirmado restaura active e limpa carência
    const recovered = evaluateBillingTransition({
      eventType: 'PAYMENT_CONFIRMED',
      now: day8,
      graceDays: 7,
      currentGraceUntil: overdue.graceUntil,
    });
    expect(recovered).toEqual({ nextStatus: 'active', graceUntil: null });
  });
});
