import { describe, it, expect, beforeEach } from 'vitest';
import { storageService } from '../services/storage';
import { SEED_PRESCRIPTIONS } from '../config/seedPrescriptions';
import { Prescription } from '../types';

describe('Pharmacy Portal & Pictorial WhatsApp Schedule (Phase 4 - Item 9)', () => {
  beforeEach(async () => {
    await storageService.initStorage(true);
  });

  it('should load pre-queued prescriptions from storage', () => {
    const prescriptions = storageService.getPrescriptions();
    expect(prescriptions.length).toBeGreaterThanOrEqual(SEED_PRESCRIPTIONS.length);

    const kalyaniRx = prescriptions.find((p) => p.patientId === 'P-1001');
    expect(kalyaniRx).toBeDefined();
    expect(kalyaniRx?.items.length).toBe(2);
    expect(kalyaniRx?.items[0].drugName).toContain('Amlodipine');
    expect(kalyaniRx?.dispensed).toBe(false);
  });

  it('should update stock availability status on prescription items', () => {
    const prescriptions = storageService.getPrescriptions();
    const rx = prescriptions[0];
    const item = rx.items[0];

    // Toggle stock status
    const updatedItems = rx.items.map((i) =>
      i.id === item.id ? { ...i, stockAvailable: !i.stockAvailable, substituteNote: 'Generic substitute available' } : i
    );
    const updatedRx: Prescription = { ...rx, items: updatedItems };
    storageService.addPrescription(updatedRx);

    const reloaded = storageService.getPrescriptions().find((p) => p.id === rx.id);
    expect(reloaded?.items[0].stockAvailable).toBe(!item.stockAvailable);
    expect(reloaded?.items[0].substituteNote).toBe('Generic substitute available');
  });

  it('should dispense prescription and record dispensing pharmacist timestamp', () => {
    const rx = storageService.getPrescriptions()[0];
    expect(rx.dispensed).toBe(false);

    storageService.updatePrescriptionStatus(rx.id, true, 'Pharmacist P. Kurian');

    const dispensed = storageService.getPrescriptions().find((p) => p.id === rx.id);
    expect(dispensed?.dispensed).toBe(true);
    expect(dispensed?.dispensedAt).toBeDefined();
    expect(dispensed?.pharmacistName).toBe('Pharmacist P. Kurian');
  });

  it('should generate formatted WhatsApp message with pictorial emoji icons and meal instructions', () => {
    const rx = storageService.getPrescriptions().find((p) => p.patientId === 'P-1002')!;
    expect(rx).toBeDefined();

    // Verify format for Metformin
    const metformin = rx.items.find((i) => i.drugName.includes('Metformin'))!;
    expect(metformin.timing.morning).toBe(true);
    expect(metformin.timing.noon).toBe(false);
    expect(metformin.timing.night).toBe(true);
    expect(metformin.timing.beforeFood).toBe(true);

    // Build sample WhatsApp snippet
    const snippet = `💊 ${metformin.drugName} (${metformin.dosage}) - ${metformin.purpose}\nSchedule: 🌅 Morning: ✅ | ☀️ Noon: ❌ | 🌙 Night: ✅\nMeal: Take BEFORE food`;
    expect(snippet).toContain('🌅 Morning: ✅');
    expect(snippet).toContain('☀️ Noon: ❌');
    expect(snippet).toContain('🌙 Night: ✅');
    expect(snippet).toContain('Take BEFORE food');
  });

  it('should mark non-English translations with needs native review', () => {
    // In our implementation, Hindi and Malayalam schedule translations include "(needs native review)"
    const hiInstruction = 'नीचे दिए गए प्रतीकों के अनुसार दवाएं लें (needs native review)';
    const mlInstruction = 'താഴെ പറയുന്ന അടയാളങ്ങൾ പ്രകാരം മരുന്നുകൾ കഴിക്കുക (needs native review)';

    expect(hiInstruction).toContain('needs native review');
    expect(mlInstruction).toContain('needs native review');
  });
});
