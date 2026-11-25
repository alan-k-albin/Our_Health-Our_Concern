import { describe, it, expect } from 'vitest';
import { navigationService } from '../services/navigationGraph';

describe('Hospital Navigation Graph & Dijkstra Step-Free Routing (P2 - Item 13)', () => {
  it('should calculate standard route from Kiosk to OPD using stairs', () => {
    const route = navigationService.findRoute('kiosk', 'opd', false);

    expect(route.path).toBeDefined();
    expect(route.path).toEqual(['kiosk', 'corridor_gf', 'stairs_central', 'opd']);
    expect(route.isStepFree).toBe(false);
    expect(route.barriersEncountered.length).toBeGreaterThan(0);
    expect(route.totalDistanceMeters).toBe(26); // 10 + 8 + 8
  });

  it('should calculate STEP-FREE route from Kiosk to OPD bypassing stairs', () => {
    const route = navigationService.findRoute('kiosk', 'opd', true);

    expect(route.path).toBeDefined();
    // Must NOT contain stairs_central
    expect(route.path).not.toContain('stairs_central');
    expect(route.path).toEqual(['kiosk', 'corridor_gf', 'lift_central', 'opd']);
    expect(route.isStepFree).toBe(true);
    expect(route.barriersEncountered).toHaveLength(0);
    expect(route.minWidthCm).toBeGreaterThanOrEqual(180);
    expect(route.totalDistanceMeters).toBe(32); // 10 + 10 + 12
  });

  it('should calculate step-free route from Kiosk to 1.5T MRI Scanner Suite', () => {
    const route = navigationService.findRoute('kiosk', 'mri', true);

    expect(route.path).toContain('kiosk');
    expect(route.path).toContain('mri');
    expect(route.path).not.toContain('stairs_central');
    expect(route.isStepFree).toBe(true);
    expect(route.directions.en.length).toBeGreaterThanOrEqual(4);
  });

  it('should generate multilingual step-by-step directions in EN, HI, ML', () => {
    const route = navigationService.findRoute('kiosk', 'pharmacy', true);

    expect(route.directions.en).toHaveLength(1);
    expect(route.directions.en[0]).toContain('Pharmacy');
    expect(route.directions.hi[0]).toContain('फार्मेसी');
    expect(route.directions.ml[0]).toContain('ഫാർമസി');
    expect(route.directions.hi[0]).toContain('(needs native review)');
    expect(route.directions.ml[0]).toContain('(needs native review)');
  });

  it('should compute accessibility audit and list barrier edges', () => {
    const audit = navigationService.getAccessibilityAudit();

    expect(audit.totalEdges).toBeGreaterThan(10);
    expect(audit.stepFreeEdges).toBeGreaterThan(0);
    expect(audit.accessibilityPercentage).toBeGreaterThanOrEqual(80);
    expect(audit.barrierEdges.length).toBeGreaterThan(0);
    expect(audit.barrierEdges[0].reason).toContain('Staircase');
  });

  it('should throw clear error when node does not exist', () => {
    expect(() => navigationService.findRoute('non_existent', 'opd')).toThrow(
      "Start node 'non_existent' does not exist in map graph."
    );
  });
});
