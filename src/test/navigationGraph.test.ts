import { describe, it, expect } from 'vitest';
import { 
  navigationService, 
  HOSPITAL_NODES, 
  HOSPITAL_EDGES, 
  METRIC_DISCLAIMER 
} from '../services/navigationGraph';

describe('Part C: Slim Accessible Map & Dijkstra Routing Engine (C1, C2, C3)', () => {
  // C1 Tests
  it('C1: graph has exactly 8 nodes on one single floor', () => {
    const nodeKeys = Object.keys(HOSPITAL_NODES);
    expect(nodeKeys).toHaveLength(8);
    expect(nodeKeys).toEqual(
      expect.arrayContaining([
        'kiosk',
        'waiting',
        'opd1',
        'opd2',
        'lab',
        'radiology',
        'pharmacy',
        'lift',
      ])
    );

    // Verify node names
    expect(HOSPITAL_NODES['kiosk'].name).toBe('Kiosk/Entrance');
    expect(HOSPITAL_NODES['waiting'].name).toBe('Waiting Hall');
    expect(HOSPITAL_NODES['opd1'].name).toBe('Consultation Room 1');
    expect(HOSPITAL_NODES['opd2'].name).toBe('Consultation Room 2');
    expect(HOSPITAL_NODES['lab'].name).toBe('Lab');
    expect(HOSPITAL_NODES['radiology'].name).toBe('Radiology');
    expect(HOSPITAL_NODES['pharmacy'].name).toBe('Pharmacy');
    expect(HOSPITAL_NODES['lift'].name).toBe('Lift/Exit');
  });

  it('C1: edges have {lengthM, stepFree, clearWidthCm} with seeded stair link and narrow doorway', () => {
    // 1. Stair-only link: waiting -> opd1
    const stairEdge = HOSPITAL_EDGES.find(
      (e) => e.from === 'waiting' && e.to === 'opd1'
    );
    expect(stairEdge).toBeDefined();
    expect(stairEdge?.stepFree).toBe(false);
    expect(stairEdge?.isStairOnly).toBe(true);
    expect(stairEdge?.lengthM).toBe(8);

    // 2. Narrow doorway (<80 cm): opd1 -> opd2
    const narrowEdge = HOSPITAL_EDGES.find(
      (e) => e.from === 'opd1' && e.to === 'opd2'
    );
    expect(narrowEdge).toBeDefined();
    expect(narrowEdge?.stepFree).toBe(true);
    expect(narrowEdge?.clearWidthCm).toBeLessThan(80);
    expect(narrowEdge?.clearWidthCm).toBe(72);
    expect(narrowEdge?.isNarrowDoor).toBe(true);

    // 3. Every edge has length, width, and description
    expect(METRIC_DISCLAIMER).toBeDefined();
    for (const e of HOSPITAL_EDGES) {
      expect(e.lengthM).toBeGreaterThan(0);
      expect(e.clearWidthCm).toBeGreaterThan(0);
      expect(typeof e.stepFree).toBe('boolean');
      expect(e.descriptionEn.length).toBeGreaterThan(10);
    }
  });

  // C2 & C3 Tests: Standard route finds shortest path
  it('C3: standard route finds shortest path (using stairs or narrow door)', () => {
    // 1. Kiosk to Consultation Room 1: standard uses 8m stair shortcut (10m + 8m = 18m)
    const routeStairs = navigationService.findRoute('kiosk', 'opd1', false);
    expect(routeStairs.path).toEqual(['kiosk', 'waiting', 'opd1']);
    expect(routeStairs.totalLengthM).toBe(18);
    expect(routeStairs.isStepFree).toBe(false);
    expect(routeStairs.barriersEncountered.some((b) => b.includes('Staircase'))).toBe(true);

    // 2. Consultation Room 1 to 2: standard uses 6m narrow doorway
    const routeNarrow = navigationService.findRoute('opd1', 'opd2', false);
    expect(routeNarrow.path).toEqual(['opd1', 'opd2']);
    expect(routeNarrow.totalLengthM).toBe(6);
  });

  // C2 & C3 Tests: Wheelchair constraint avoids stairs and narrow doors
  it('C3: wheelchair constraint avoids stairs and narrow doors (filters stepFree: true and clearWidthCm >= 80)', () => {
    // 1. Kiosk to Consultation Room 1: wheelchair avoids stairs, routes via Lift (10 + 8 + 8 = 26m)
    const wheelchairRoute = navigationService.findRoute('kiosk', 'opd1', true);
    expect(wheelchairRoute.path).toEqual(['kiosk', 'waiting', 'lift', 'opd1']);
    expect(wheelchairRoute.totalLengthM).toBe(26);
    expect(wheelchairRoute.isStepFree).toBe(true);
    expect(wheelchairRoute.minClearWidthCm).toBeGreaterThanOrEqual(80);
    expect(wheelchairRoute.barriersEncountered).toHaveLength(0);

    // 2. Consultation Room 1 to 2: wheelchair avoids 72cm narrow doorway, routes via Lift (8 + 12 = 20m)
    const wheelchairRoomRoute = navigationService.findRoute('opd1', 'opd2', true);
    expect(wheelchairRoomRoute.path).toEqual(['opd1', 'lift', 'opd2']);
    expect(wheelchairRoomRoute.totalLengthM).toBe(20);
    expect(wheelchairRoomRoute.isStepFree).toBe(true);
    expect(wheelchairRoomRoute.minClearWidthCm).toBeGreaterThanOrEqual(80);
  });

  // C2 & C3 Tests: Lift outage re-routes
  it('C3: lift outage dynamically re-routes wheelchair route', () => {
    // In-service: Kiosk to Consultation Room 2 uses Lift (10 + 8 + 12 = 30m)
    const normalRoute = navigationService.findRoute('kiosk', 'opd2', true, false);
    expect(normalRoute.path).toEqual(['kiosk', 'waiting', 'lift', 'opd2']);
    expect(normalRoute.totalLengthM).toBe(30);

    // Out of service: Lift removed dynamically -> re-routes via Lab and Radiology (10 + 10 + 12 + 14 = 46m)
    const reRoute = navigationService.findRoute('kiosk', 'opd2', true, true);
    expect(reRoute.path).toEqual(['kiosk', 'waiting', 'lab', 'radiology', 'opd2']);
    expect(reRoute.totalLengthM).toBe(46);
    expect(reRoute.path).not.toContain('lift');
    expect(reRoute.isStepFree).toBe(true);
    expect(reRoute.minClearWidthCm).toBeGreaterThanOrEqual(80);
  });

  // C2 & C3 Tests: Disconnected fallback
  it('C3: disconnected fallback says "no step-free route found; request attendant"', () => {
    // When Lift is out of service, Consultation Room 1 is only reachable via stairs (from waiting)
    // or narrow door (from opd2). Neither is wheelchair accessible.
    const blockedRoute = navigationService.findRoute('kiosk', 'opd1', true, true);

    expect(blockedRoute.path).toHaveLength(0);
    expect(blockedRoute.totalLengthM).toBe(0);
    expect(blockedRoute.fallbackNotice?.toLowerCase()).toContain(
      'no step-free route found; request attendant'
    );
    expect(blockedRoute.directions.en[0].toLowerCase()).toContain(
      'no step-free route found; request attendant'
    );
    expect(blockedRoute.directions.hi[0]).toContain('(needs native review)');
    expect(blockedRoute.directions.ml[0]).toContain('(needs native review)');
  });

  // C3 Test: Graph holds no patient data
  it('C3: graph holds strictly architectural data and zero patient data', () => {
    const rawJson = JSON.stringify({ nodes: HOSPITAL_NODES, edges: HOSPITAL_EDGES });

    // Zero patient IDs (P-XXXX)
    expect(rawJson).not.toMatch(/P-\d{4}/);
    // Zero persona names
    expect(rawJson).not.toContain('Kalyani');
    expect(rawJson).not.toContain('Ramesh');
    expect(rawJson).not.toContain('Priya');
    expect(rawJson).not.toContain('Rajesh');
    expect(rawJson).not.toContain('Ananya');
    // Zero clinical diagnoses
    expect(rawJson).not.toContain('Creatinine');
    expect(rawJson).not.toContain('HbA1c');
    expect(rawJson).not.toContain('hypertension');
    expect(rawJson).not.toContain('carcinoma');
  });

  it('C2: generates multilingual turn-by-turn text step list in en/hi/ml marked needs native review', () => {
    const route = navigationService.findRoute('kiosk', 'pharmacy', true);
    expect(route.directions.en.length).toBeGreaterThan(0);
    expect(route.directions.hi.length).toBe(route.directions.en.length);
    expect(route.directions.ml.length).toBe(route.directions.en.length);

    for (const d of route.directions.hi) {
      expect(d).toContain('(needs native review)');
    }
    for (const d of route.directions.ml) {
      expect(d).toContain('(needs native review)');
    }
  });

  it('C1: generates facility accessibility audit report', () => {
    const audit = navigationService.getAccessibilityAudit();
    expect(audit.totalNodes).toBe(8);
    expect(audit.totalEdges).toBe(11);
    expect(audit.barrierEdges.length).toBe(2); // 1 stair link, 1 narrow doorway
    expect(audit.barrierEdges.some((b) => b.reason.includes('Staircase'))).toBe(true);
    expect(audit.barrierEdges.some((b) => b.reason.includes('Narrow doorway'))).toBe(true);
  });
});
