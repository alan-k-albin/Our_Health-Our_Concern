/**
 * CareReceipt Hospital Navigation Graph & Dijkstra Accessible Routing Engine
 * Implements SPEC.md Item 13:
 * - Hospital floor plan graph with nodes (kiosk, OPD, lab, X-ray, CT, MRI, pharmacy, toilets, lifts, ramps)
 * - Edges annotated with stepFree: boolean, widthCm: number, distance: number
 * - Dijkstra shortest-path pathfinding supporting standard and profile-aware step-free routing
 * - Multilingual turn-by-turn written directions (English, Hindi, Malayalam)
 * - Accessibility barrier evaluation and compliance scoring
 */

export interface MapNode {
  id: string;
  name: string;
  floor: 0 | 1;
  x: number;
  y: number;
  category: 'entry' | 'kiosk' | 'clinical' | 'diagnostic' | 'amenity' | 'transit';
  icon: string;
}

export interface MapEdge {
  from: string;
  to: string;
  distanceMeters: number;
  stepFree: boolean;
  widthCm: number;
  descriptionEn: string;
  descriptionHi: string;
  descriptionMl: string;
}

export interface RouteResult {
  path: string[];
  totalDistanceMeters: number;
  isStepFree: boolean;
  minWidthCm: number;
  directions: {
    en: string[];
    hi: string[];
    ml: string[];
  };
  barriersEncountered: string[];
}

export interface HospitalGraph {
  nodes: Record<string, MapNode>;
  edges: MapEdge[];
}

// ==========================================
// 1. Palakkad District Hospital Floor Plan Data
// ==========================================

export const HOSPITAL_NODES: Record<string, MapNode> = {
  entrance: {
    id: 'entrance',
    name: 'Main Hospital Entrance',
    floor: 0,
    x: 80,
    y: 340,
    category: 'entry',
    icon: 'door-open',
  },
  kiosk: {
    id: 'kiosk',
    name: 'Self-Service Accessibility Kiosk',
    floor: 0,
    x: 180,
    y: 340,
    category: 'kiosk',
    icon: 'touchpad',
  },
  pharmacy: {
    id: 'pharmacy',
    name: 'Outpatient Pharmacy (Counter 1-4)',
    floor: 0,
    x: 320,
    y: 340,
    category: 'clinical',
    icon: 'pill',
  },
  toilets_gf: {
    id: 'toilets_gf',
    name: 'Ground Floor Accessible Restrooms',
    floor: 0,
    x: 460,
    y: 340,
    category: 'amenity',
    icon: 'bath',
  },
  corridor_gf: {
    id: 'corridor_gf',
    name: 'Ground Floor Central Atrium Junction',
    floor: 0,
    x: 240,
    y: 260,
    category: 'transit',
    icon: 'milestone',
  },
  ramp_gf: {
    id: 'ramp_gf',
    name: 'East Wing Wheelchair Ramp (1:12 slope)',
    floor: 0,
    x: 380,
    y: 260,
    category: 'transit',
    icon: 'accessibility',
  },
  stairs_central: {
    id: 'stairs_central',
    name: 'Central Atrium Staircase (18 Steps)',
    floor: 0,
    x: 240,
    y: 180,
    category: 'transit',
    icon: 'footprints',
  },
  lift_central: {
    id: 'lift_central',
    name: 'Central Bed Elevator / Lift #1',
    floor: 0,
    x: 140,
    y: 200,
    category: 'transit',
    icon: 'arrow-up-down',
  },
  opd: {
    id: 'opd',
    name: '1st Floor Outpatient Consultation (OPD)',
    floor: 1,
    x: 240,
    y: 100,
    category: 'clinical',
    icon: 'stethoscope',
  },
  toilets_1f: {
    id: 'toilets_1f',
    name: '1st Floor Universal Accessible Restrooms',
    floor: 1,
    x: 140,
    y: 100,
    category: 'amenity',
    icon: 'bath',
  },
  lab: {
    id: 'lab',
    name: 'Central Diagnostic & Biochemistry Lab',
    floor: 1,
    x: 420,
    y: 100,
    category: 'diagnostic',
    icon: 'flask-conical',
  },
  corridor_rad: {
    id: 'corridor_rad',
    name: '1st Floor Radiology Wing Corridor',
    floor: 1,
    x: 580,
    y: 160,
    category: 'transit',
    icon: 'milestone',
  },
  xray: {
    id: 'xray',
    name: 'Digital X-Ray Suite (Room 104)',
    floor: 1,
    x: 580,
    y: 80,
    category: 'diagnostic',
    icon: 'scan',
  },
  ct: {
    id: 'ct',
    name: '128-Slice CT Scanner Suite (Room 106)',
    floor: 1,
    x: 740,
    y: 80,
    category: 'diagnostic',
    icon: 'scan-line',
  },
  mri: {
    id: 'mri',
    name: '1.5T MRI Scanner Suite (Room 108)',
    floor: 1,
    x: 740,
    y: 200,
    category: 'diagnostic',
    icon: 'activity',
  },
};

export const HOSPITAL_EDGES: MapEdge[] = [
  // Ground floor corridors
  {
    from: 'entrance',
    to: 'kiosk',
    distanceMeters: 8,
    stepFree: true,
    widthCm: 260,
    descriptionEn: 'Enter atrium and proceed 8m straight to Self-Service Kiosk.',
    descriptionHi: 'प्रवेश द्वार से सीधे 8 मीटर स्वयं सेवा कियोस्क की ओर बढ़ें। (needs native review)',
    descriptionMl: 'പ്രധാന കവാടത്തിൽ നിന്ന് 8 മീറ്റർ നേരെ കിയോസ്കിലേക്ക് പോകുക. (needs native review)',
  },
  {
    from: 'kiosk',
    to: 'corridor_gf',
    distanceMeters: 10,
    stepFree: true,
    widthCm: 240,
    descriptionEn: 'From Kiosk, follow tactile floor paving to Central Atrium Junction (10m).',
    descriptionHi: 'कियोस्क से केंद्रीय एट्रियम जंक्शन की ओर स्पर्शनीय टाइलों का पालन करें (10 मी)। (needs native review)',
    descriptionMl: 'കിയോസ്കിൽ നിന്ന് സെൻട്രൽ ആട്രിയം ജംഗ്ഷനിലേക്ക് സ്പർശന ടൈലുകൾ പിന്തുടരുക (10 മീ). (needs native review)',
  },
  {
    from: 'kiosk',
    to: 'pharmacy',
    distanceMeters: 14,
    stepFree: true,
    widthCm: 240,
    descriptionEn: 'From Kiosk, proceed east down ground hallway to Pharmacy Counters (14m).',
    descriptionHi: 'कियोस्क से पूर्व की ओर फार्मेसी काउंटर की ओर बढ़ें (14 मी)। (needs native review)',
    descriptionMl: 'കിയോസ്കിൽ നിന്ന് കിഴക്കോട്ട് ഫാർമസി കൗണ്ടറിലേക്ക് പോകുക (14 മീ). (needs native review)',
  },
  {
    from: 'pharmacy',
    to: 'toilets_gf',
    distanceMeters: 12,
    stepFree: true,
    widthCm: 200,
    descriptionEn: 'Proceed past pharmacy to Ground Floor Accessible Restrooms (12m).',
    descriptionHi: 'फार्मेसी के आगे भूतल सुलभ शौचालय की ओर जाएं (12 मी)। (needs native review)',
    descriptionMl: 'ഫാർമസിക്ക് അപ്പുറം താഴത്തെ നിലയിലെ ശുചിമുറിയിലേക്ക് പോകുക (12 മീ). (needs native review)',
  },
  // Vertical transit options from Atrium
  {
    from: 'corridor_gf',
    to: 'lift_central',
    distanceMeters: 10,
    stepFree: true,
    widthCm: 180,
    descriptionEn: 'Turn left to Central Elevator #1 (Clearance: 120cm door, audio voice guidance).',
    descriptionHi: 'सेंट्रल लिफ्ट #1 के लिए बाएं मुड़ें (120 सेमी चौड़ा दरवाजा, ऑडियो घोषणा)। (needs native review)',
    descriptionMl: 'സെൻട്രൽ ലിഫ്റ്റ് #1 ലേക്ക് ഇടത്തോട്ട് തിരിയുക (120 സെ.മീ വാതിൽ, ശബ്ദ അറിയിപ്പ്). (needs native review)',
  },
  {
    from: 'corridor_gf',
    to: 'stairs_central',
    distanceMeters: 8,
    stepFree: false, // BARRIER: Stairs
    widthCm: 180,
    descriptionEn: 'Proceed forward to Central Staircase (18 steps, stepped access only).',
    descriptionHi: 'केंद्रीय सीढ़ियों की ओर आगे बढ़ें (18 सीढ़ियाँ, केवल पैदल)। (needs native review)',
    descriptionMl: 'സെൻട്രൽ ഗോവണിയിലേക്ക് മുന്നോട്ട് പോകുക (18 പടികൾ, ചുവടുകൾ മാത്രം). (needs native review)',
  },
  {
    from: 'corridor_gf',
    to: 'ramp_gf',
    distanceMeters: 14,
    stepFree: true,
    widthCm: 180,
    descriptionEn: 'Turn right to East Wing Ramp (Gentle 1:12 ADA slope with double handrails).',
    descriptionHi: 'ईस्ट विंग रैंप के लिए दाएं मुड़ें (हैंडरेल्स के साथ 1:12 रैंप)। (needs native review)',
    descriptionMl: 'ഈസ്റ്റ് വിംഗ് റാമ്പിലേക്ക് വലത്തോട്ട് തിരിയുക (ഹാൻഡ്റെയിലുകളോടെ 1:12 റാമ്പ്). (needs native review)',
  },
  // First floor connections
  {
    from: 'lift_central',
    to: 'opd',
    distanceMeters: 12,
    stepFree: true,
    widthCm: 200,
    descriptionEn: 'Exit lift on 1st Floor and turn right into OPD Consultation Suites (12m).',
    descriptionHi: 'पहली मंजिल पर लिफ्ट से बाहर निकलें और ओपीडी सूट में दाएं मुड़ें (12 मी)। (needs native review)',
    descriptionMl: 'ഒന്നാം നിലയിൽ ലിഫ്റ്റിൽ നിന്ന് പുറത്തിറങ്ങി ഒപിഡി സ്യൂട്ടുകളിലേക്ക് വലത്തോട്ട് തിരിയുക (12 മീ). (needs native review)',
  },
  {
    from: 'lift_central',
    to: 'toilets_1f',
    distanceMeters: 8,
    stepFree: true,
    widthCm: 180,
    descriptionEn: 'Exit lift and turn left to 1st Floor Universal Restrooms (8m).',
    descriptionHi: 'लिफ्ट से बाहर निकलें और पहली मंजिल के शौचालय के लिए बाएं मुड़ें (8 मी)। (needs native review)',
    descriptionMl: 'ലിഫ്റ്റിൽ നിന്ന് ഇറങ്ങി ഒന്നാം നിലയിലെ ശുചിമുറിയിലേക്ക് ഇടത്തോട്ട് തിരിയുക (8 മീ). (needs native review)',
  },
  {
    from: 'stairs_central',
    to: 'opd',
    distanceMeters: 8,
    stepFree: false, // BARRIER: Stairs
    descriptionEn: 'Climb 18 stairs to 1st Floor OPD arrival landing (8m).',
    descriptionHi: 'पहली मंजिल ओपीडी लैंडिंग के लिए 18 सीढ़ियाँ चढ़ें (8 मी)। (needs native review)',
    descriptionMl: 'ഒന്നാം നിലയിലെ ഒപിഡിയിലേക്ക് 18 പടികൾ കയറുക (8 മീ). (needs native review)',
    widthCm: 180,
  },
  {
    from: 'ramp_gf',
    to: 'lab',
    distanceMeters: 20,
    stepFree: true,
    widthCm: 180,
    descriptionEn: 'Ascend ramp to 1st Floor East landing, directly entering Central Lab (20m).',
    descriptionHi: 'रैंप से पहली मंजिल पर जाएं, सीधे सेंट्रल लैब में प्रवेश करें (20 मी)। (needs native review)',
    descriptionMl: 'റാമ്പ് വഴി ഒന്നാം നിലയിലെത്തി സെൻട്രൽ ലാബിലേക്ക് പ്രവേശിക്കുക (20 മീ). (needs native review)',
  },
  {
    from: 'opd',
    to: 'lab',
    distanceMeters: 18,
    stepFree: true,
    widthCm: 220,
    descriptionEn: 'From OPD, follow level hallway east to Central Lab (18m).',
    descriptionHi: 'ओपीडी से सेंट्रल लैब की ओर पूर्व में समतल हॉलवे का पालन करें (18 मी)। (needs native review)',
    descriptionMl: 'ഒപിഡിയിൽ നിന്ന് കിഴക്കോട്ട് സെൻട്രൽ ലാബിലേക്ക് പോകുക (18 മീ). (needs native review)',
  },
  {
    from: 'lab',
    to: 'corridor_rad',
    distanceMeters: 16,
    stepFree: true,
    widthCm: 200,
    descriptionEn: 'Pass through double automatic fire doors into Radiology Wing (16m).',
    descriptionHi: 'स्वचालित दरवाजों से होकर रेडियोलॉजी विंग में जाएं (16 मी)। (needs native review)',
    descriptionMl: 'ഓട്ടോമാറ്റിക് വാതിലുകൾ കടന്ന് റേഡിയോളജി വിഭാഗത്തിലേക്ക് പോകുക (16 മീ). (needs native review)',
  },
  {
    from: 'corridor_rad',
    to: 'xray',
    distanceMeters: 8,
    stepFree: true,
    widthCm: 180,
    descriptionEn: 'Turn left to Digital X-Ray Suite Room 104 (8m).',
    descriptionHi: 'डिजिटल एक्स-रे रूम 104 के लिए बाएं मुड़ें (8 मी)। (needs native review)',
    descriptionMl: 'ഡിജിറ്റൽ എക്സ്-റേ റൂം 104 ലേക്ക് ഇടത്തോട്ട് തിരിയുക (8 മീ). (needs native review)',
  },
  {
    from: 'corridor_rad',
    to: 'ct',
    distanceMeters: 16,
    stepFree: true,
    widthCm: 180,
    descriptionEn: 'Proceed forward down Radiology hallway to CT Suite Room 106 (16m).',
    descriptionHi: 'रेडियोलॉजी हॉलवे से सीटी सूट रूम 106 की ओर आगे बढ़ें (16 मी)। (needs native review)',
    descriptionMl: 'റേഡിയോളജി ഇടനാഴിയിലൂടെ സിടി സ്യൂട്ട് റൂം 106 ലേക്ക് മുന്നോട്ട് പോകുക (16 മീ). (needs native review)',
  },
  {
    from: 'corridor_rad',
    to: 'mri',
    distanceMeters: 18,
    stepFree: true,
    widthCm: 180,
    descriptionEn: 'Proceed to end of wing to 1.5T MRI Suite Room 108 (18m, RF-shielded doorway).',
    descriptionHi: 'विंग के अंत में 1.5T एमआरआई रूम 108 की ओर बढ़ें (18 मी)। (needs native review)',
    descriptionMl: 'വിഭാഗത്തിന്റെ അറ്റത്തുള്ള 1.5T എംആർഐ റൂം 108 ലേക്ക് പോകുക (18 മീ). (needs native review)',
  },
];

// ==========================================
// 2. Dijkstra Algorithm Implementation
// ==========================================

export class NavigationService {
  private nodes: Record<string, MapNode>;
  private edges: MapEdge[];

  constructor(nodes = HOSPITAL_NODES, edges = HOSPITAL_EDGES) {
    this.nodes = nodes;
    this.edges = edges;
  }

  /**
   * Computes the shortest route between startNode and endNode.
   * If requireStepFree is true, filters out any edge that contains stairs or steps.
   */
  public findRoute(
    startNodeId: string,
    endNodeId: string,
    requireStepFree: boolean = false
  ): RouteResult {
    if (!this.nodes[startNodeId]) {
      throw new Error(`Start node '${startNodeId}' does not exist in map graph.`);
    }
    if (!this.nodes[endNodeId]) {
      throw new Error(`End node '${endNodeId}' does not exist in map graph.`);
    }

    if (startNodeId === endNodeId) {
      return {
        path: [startNodeId],
        totalDistanceMeters: 0,
        isStepFree: true,
        minWidthCm: 200,
        directions: {
          en: ['You are already at your destination.'],
          hi: ['आप पहले से ही अपने गंतव्य पर हैं। (needs native review)'],
          ml: ['നിങ്ങൾ ഇതിനകം ലക്ഷ്യസ്ഥാനത്താണ്. (needs native review)'],
        },
        barriersEncountered: [],
      };
    }

    // Build adjacency map (undirected graph)
    const adj = new Map<string, Array<{ to: string; edge: MapEdge }>>();
    for (const edge of this.edges) {
      // If stepFree required, ignore non-stepFree edges
      if (requireStepFree && !edge.stepFree) {
        continue;
      }

      if (!adj.has(edge.from)) adj.set(edge.from, []);
      if (!adj.has(edge.to)) adj.set(edge.to, []);

      adj.get(edge.from)!.push({ to: edge.to, edge });
      adj.get(edge.to)!.push({ to: edge.from, edge });
    }

    // Dijkstra priority queue structures
    const distances: Record<string, number> = {};
    const previous: Record<string, { from: string; edge: MapEdge } | null> = {};
    const unvisited = new Set<string>(Object.keys(this.nodes));

    for (const id of Object.keys(this.nodes)) {
      distances[id] = Infinity;
      previous[id] = null;
    }
    distances[startNodeId] = 0;

    while (unvisited.size > 0) {
      // Find unvisited node with smallest distance
      let currentId: string | null = null;
      let minDistance = Infinity;

      for (const id of unvisited) {
        if (distances[id] < minDistance) {
          minDistance = distances[id];
          currentId = id;
        }
      }

      if (currentId === null || minDistance === Infinity) {
        break; // Remaining nodes unreachable
      }

      if (currentId === endNodeId) {
        break; // Destination reached!
      }

      unvisited.delete(currentId);

      const neighbors = adj.get(currentId) || [];
      for (const { to, edge } of neighbors) {
        if (!unvisited.has(to)) continue;

        const alt = distances[currentId] + edge.distanceMeters;
        if (alt < distances[to]) {
          distances[to] = alt;
          previous[to] = { from: currentId, edge };
        }
      }
    }

    if (distances[endNodeId] === Infinity) {
      throw new Error(
        `No ${requireStepFree ? 'step-free ' : ''}route found between ${startNodeId} and ${endNodeId}.`
      );
    }

    // Reconstruct path
    const path: string[] = [];
    const usedEdges: MapEdge[] = [];
    let curr: string | null = endNodeId;

    while (curr && curr !== startNodeId) {
      path.unshift(curr);
      const prevInfo: { from: string; edge: MapEdge } | null = previous[curr];
      if (prevInfo) {
        usedEdges.unshift(prevInfo.edge);
        curr = prevInfo.from;
      } else {
        break;
      }
    }
    path.unshift(startNodeId);

    // Compute metrics
    const totalDistanceMeters = distances[endNodeId];
    const isStepFree = usedEdges.every((e) => e.stepFree);
    const minWidthCm = usedEdges.reduce((min, e) => Math.min(min, e.widthCm), 300);

    const barriersEncountered: string[] = [];
    if (!isStepFree) {
      barriersEncountered.push('Central Atrium Staircase (18 Steps - Stepped Access)');
    }

    // Assemble step-by-step directions
    const directionsEn = usedEdges.map((e) => e.descriptionEn);
    const directionsHi = usedEdges.map((e) => e.descriptionHi);
    const directionsMl = usedEdges.map((e) => e.descriptionMl);

    return {
      path,
      totalDistanceMeters,
      isStepFree,
      minWidthCm,
      directions: {
        en: directionsEn,
        hi: directionsHi,
        ml: directionsMl,
      },
      barriersEncountered,
    };
  }

  /**
   * Audits the graph for accessibility barriers.
   */
  public getAccessibilityAudit(): {
    totalEdges: number;
    stepFreeEdges: number;
    barrierEdges: Array<{ from: string; to: string; reason: string }>;
    accessibilityPercentage: number;
  } {
    const totalEdges = this.edges.length;
    const stepFreeEdges = this.edges.filter((e) => e.stepFree).length;
    const barrierEdges = this.edges
      .filter((e) => !e.stepFree)
      .map((e) => ({
        from: this.nodes[e.from].name,
        to: this.nodes[e.to].name,
        reason: 'Staircase / Non-level gradient without wheelchair ramp',
      }));

    const accessibilityPercentage = Math.round((stepFreeEdges / totalEdges) * 100);

    return {
      totalEdges,
      stepFreeEdges,
      barrierEdges,
      accessibilityPercentage,
    };
  }
}

export const navigationService = new NavigationService();
