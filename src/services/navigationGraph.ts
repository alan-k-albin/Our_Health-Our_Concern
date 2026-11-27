/**
 * CareReceipt Accessible Floor Plan & Dijkstra Routing Engine (Phase 5 - Part C)
 * 
 * Specifications:
 * - One floor only, exactly 8 nodes (Kiosk/Entrance, Waiting Hall, Consultation Room 1,
 *   Consultation Room 2, Lab, Radiology, Pharmacy, Lift/Exit).
 * - Edges annotated with { lengthM, stepFree: boolean, clearWidthCm }.
 * - Seeded one stair-only link (waiting -> opd1) and one narrow doorway <80 cm (opd1 -> opd2, 72cm).
 * - Pure Dijkstra implementation supporting:
 *   * Standard shortest path
 *   * Wheelchair constraint (stepFree === true AND clearWidthCm >= 80)
 *   * Lift Out of Service dynamic removal & re-routing
 *   * Disconnected fallback: "No step-free route found; request attendant."
 * - Multilingual turn-by-turn directions in en, hi, ml (marked "needs native review").
 * - Zero patient data stored in graph.
 * - Every metric labelled: "placeholder / synthetic, facilities team to validate".
 */

export interface MapNode {
  id: string;
  name: string;
  x: number;
  y: number;
  category: 'entry' | 'kiosk' | 'waiting' | 'clinical' | 'diagnostic' | 'pharmacy' | 'transit';
  icon: string;
}

export interface MapEdge {
  from: string;
  to: string;
  lengthM: number;
  distanceMeters: number; // Backward compatibility alias
  stepFree: boolean;
  clearWidthCm: number;
  widthCm: number; // Backward compatibility alias
  isStairOnly?: boolean;
  isNarrowDoor?: boolean;
  descriptionEn: string;
  descriptionHi: string;
  descriptionMl: string;
}

export interface RouteResult {
  path: string[];
  totalDistanceMeters: number;
  totalLengthM: number;
  isStepFree: boolean;
  minWidthCm: number;
  minClearWidthCm: number;
  directions: {
    en: string[];
    hi: string[];
    ml: string[];
  };
  barriersEncountered: string[];
  fallbackNotice?: string;
}

export interface HospitalGraph {
  nodes: Record<string, MapNode>;
  edges: MapEdge[];
}

export const METRIC_DISCLAIMER = 'placeholder / synthetic, facilities team to validate';

// ============================================================================
// Exactly 8 Single-Floor Nodes (C1)
// ============================================================================
export const HOSPITAL_NODES: Record<string, MapNode> = {
  kiosk: {
    id: 'kiosk',
    name: 'Kiosk/Entrance',
    x: 80,
    y: 200,
    category: 'kiosk',
    icon: 'door-open',
  },
  waiting: {
    id: 'waiting',
    name: 'Waiting Hall',
    x: 240,
    y: 200,
    category: 'waiting',
    icon: 'users',
  },
  opd1: {
    id: 'opd1',
    name: 'Consultation Room 1',
    x: 440,
    y: 70,
    category: 'clinical',
    icon: 'stethoscope',
  },
  opd2: {
    id: 'opd2',
    name: 'Consultation Room 2',
    x: 620,
    y: 70,
    category: 'clinical',
    icon: 'stethoscope',
  },
  lab: {
    id: 'lab',
    name: 'Lab',
    x: 440,
    y: 330,
    category: 'diagnostic',
    icon: 'flask-conical',
  },
  radiology: {
    id: 'radiology',
    name: 'Radiology',
    x: 620,
    y: 330,
    category: 'diagnostic',
    icon: 'scan',
  },
  pharmacy: {
    id: 'pharmacy',
    name: 'Pharmacy',
    x: 740,
    y: 200,
    category: 'pharmacy',
    icon: 'pill',
  },
  lift: {
    id: 'lift',
    name: 'Lift/Exit',
    x: 240,
    y: 70,
    category: 'transit',
    icon: 'arrow-up-down',
  },
};

// Aliases for seamless routing integration across departments
export const NODE_ALIASES: Record<string, string> = {
  entrance: 'kiosk',
  opd: 'opd1',
  cardiology: 'opd1',
  pediatrics: 'opd1',
  orthopedics: 'opd2',
  ent: 'opd2',
  lab: 'lab',
  'x-ray': 'radiology',
  xray: 'radiology',
  ct: 'radiology',
  mri: 'radiology',
  pharmacy: 'pharmacy',
};

// ============================================================================
// Hospital Edges with Metric Disclaimers, 1 Stair Link, 1 Narrow Door (C1)
// ============================================================================
const RAW_EDGES = [
  // 1. Kiosk/Entrance <-> Waiting Hall
  {
    from: 'kiosk',
    to: 'waiting',
    lengthM: 10,
    stepFree: true,
    clearWidthCm: 220,
    descriptionEn: `Walk east from Kiosk/Entrance to the Waiting Hall (10m, clear width 220cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `कियोस्क/प्रवेश द्वार से पूर्व दिशा में वेटिंग हॉल की ओर जाएं (10 मी, चौड़ाई 220 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `കിയോസ്കിൽ/പ്രവേശന കവാടത്തിൽ നിന്ന് കിഴക്കോട്ട് വെയ്റ്റിംഗ് ഹാളിലേക്ക് നടക്കുക (10 മീ, വീതി 220 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 2. Waiting Hall <-> Consultation Room 1 (SEEDED STAIR-ONLY LINK, 6 steps)
  {
    from: 'waiting',
    to: 'opd1',
    lengthM: 8,
    stepFree: false, // Stair-only barrier
    clearWidthCm: 150,
    isStairOnly: true,
    descriptionEn: `Climb short staircase (6 steps) between Waiting Hall and Consultation Room 1 (8m) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `वेटिंग हॉल और परामर्श कक्ष 1 के बीच छोटी सीढ़ियां (6 सीढ़ियां) चढ़ें (8 मी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `വെയ്റ്റിംഗ് ഹാളിനും കൺസൾട്ടേഷൻ റൂം 1 നും ഇടയിലുള്ള ചെറിയ ഗോവണി (6 പടികൾ) കയറുക (8 മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 3. Waiting Hall <-> Lift/Exit (Step-Free Atrium Link)
  {
    from: 'waiting',
    to: 'lift',
    lengthM: 8,
    stepFree: true,
    clearWidthCm: 180,
    descriptionEn: `Proceed along step-free corridor from Waiting Hall to Lift/Exit (8m, clear width 180cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `वेटिंग हॉल से लिफ्ट/निकास की ओर बाधा-मुक्त गलियारे से जाएं (8 मी, चौड़ाई 180 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `വെയ്റ്റിംഗ് ഹാളിൽ നിന്ന് ലിഫ്റ്റ്/എക്സിറ്റിലേക്ക് തടസ്സമില്ലാത്ത ഇടനാഴിയിലൂടെ പോകുക (8 മീ, വീതി 180 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 4. Lift/Exit <-> Consultation Room 1 (Step-free corridor)
  {
    from: 'lift',
    to: 'opd1',
    lengthM: 8,
    stepFree: true,
    clearWidthCm: 180,
    descriptionEn: `Proceed along step-free north corridor from Lift/Exit to Consultation Room 1 (8m, clear width 180cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `लिफ्ट/निकास से परामर्श कक्ष 1 की ओर उत्तर गलियारे से जाएं (8 मी, चौड़ाई 180 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `ലിഫ്റ്റ്/എക്സിറ്റിൽ നിന്ന് കൺസൾട്ടേഷൻ റൂം 1 ലേക്ക് തടസ്സമില്ലാത്ത വടക്കൻ ഇടനാഴിയിലൂടെ പോകുക (8 മീ, വീതി 180 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 5. Lift/Exit <-> Consultation Room 2 (Step-free north corridor extension)
  {
    from: 'lift',
    to: 'opd2',
    lengthM: 12,
    stepFree: true,
    clearWidthCm: 160,
    descriptionEn: `Proceed down north corridor from Lift/Exit to Consultation Room 2 (12m, clear width 160cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `लिफ्ट/निकास से परामर्श कक्ष 2 की ओर उत्तर गलियारे से आगे बढ़ें (12 मी, चौड़ाई 160 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `ലിഫ്റ്റ്/എക്സിറ്റിൽ നിന്ന് കൺസൾട്ടേഷൻ റൂം 2 ലേക്ക് വടക്കൻ ഇടനാഴിയിലൂടെ മുന്നോട്ട് പോകുക (12 മീ, വീതി 160 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 6. Consultation Room 1 <-> Consultation Room 2 (SEEDED NARROW DOORWAY < 80cm)
  {
    from: 'opd1',
    to: 'opd2',
    lengthM: 6,
    stepFree: true,
    clearWidthCm: 72, // SEEDED NARROW DOORWAY (< 80cm barrier)
    isNarrowDoor: true,
    descriptionEn: `Pass through internal adjoining doorway between Consultation Rooms 1 & 2 (6m, narrow width 72cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `परामर्श कक्ष 1 और 2 के बीच के आंतरिक दरवाजे से गुजरें (6 मी, संकीर्ण चौड़ाई 72 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `കൺസൾട്ടേഷൻ റൂം 1 നും 2 നും ഇടയിലുള്ള ചെറിയ വാതിലിലൂടെ കടന്നുപോകുക (6 മീ, ഇടുങ്ങിയ വീതി 72 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 7. Waiting Hall <-> Diagnostic Lab
  {
    from: 'waiting',
    to: 'lab',
    lengthM: 10,
    stepFree: true,
    clearWidthCm: 180,
    descriptionEn: `Follow south hallway from Waiting Hall to Diagnostic Lab (10m, clear width 180cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `वेटिंग हॉल से डायग्नोस्टिक लैब की ओर दक्षिण हॉलवे का पालन करें (10 मी, चौड़ाई 180 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `വെയ്റ്റിംഗ് ഹാളിൽ നിന്ന് ഡയഗ്നോസ്റ്റിക് ലാബിലേക്ക് തെക്കൻ ഇടനാഴിയിലൂടെ പോകുക (10 മീ, വീതി 180 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 8. Diagnostic Lab <-> Radiology
  {
    from: 'lab',
    to: 'radiology',
    lengthM: 12,
    stepFree: true,
    clearWidthCm: 180,
    descriptionEn: `Walk east from Diagnostic Lab to Radiology & Imaging Suites (12m, clear width 180cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `डायग्नोस्टिक लैब से पूर्व दिशा में रेडियोलॉजी सूट की ओर बढ़ें (12 मी, चौड़ाई 180 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `ഡയഗ്നോസ്റ്റിക് ലാബിൽ നിന്ന് കിഴക്കോട്ട് റേഡിയോളജി വിഭാഗത്തിലേക്ക് നടക്കുക (12 മീ, വീതി 180 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 9. Radiology <-> Consultation Room 2 (East wing connecting corridor)
  {
    from: 'radiology',
    to: 'opd2',
    lengthM: 14,
    stepFree: true,
    clearWidthCm: 180,
    descriptionEn: `Take the east connecting corridor between Radiology and Consultation Room 2 (14m, clear width 180cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `रेडियोलॉजी और परामर्श कक्ष 2 के बीच पूर्वी संपर्क गलियारा लें (14 मी, चौड़ाई 180 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `റേഡിയോളജിക്കും കൺസൾട്ടേഷൻ റൂം 2 നും ഇടയിലുള്ള കിഴക്കൻ ഇടനാഴിയിലൂടെ പോകുക (14 മീ, വീതി 180 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 10. Radiology <-> Pharmacy
  {
    from: 'radiology',
    to: 'pharmacy',
    lengthM: 10,
    stepFree: true,
    clearWidthCm: 180,
    descriptionEn: `Proceed northeast from Radiology directly to Outpatient Pharmacy (10m, clear width 180cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `रेडियोलॉजी से सीधे आउटपेशेंट फार्मेसी की ओर बढ़ें (10 मी, चौड़ाई 180 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `റേഡിയോളജിയിൽ നിന്ന് നേരിട്ട് ഒപി ഫാർമസിയിലേക്ക് പോകുക (10 മീ, വീതി 180 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
  // 11. Waiting Hall <-> Pharmacy
  {
    from: 'waiting',
    to: 'pharmacy',
    lengthM: 18,
    stepFree: true,
    clearWidthCm: 180,
    descriptionEn: `Proceed along central east concourse from Waiting Hall to Outpatient Pharmacy (18m, clear width 180cm) [${METRIC_DISCLAIMER}].`,
    descriptionHi: `वेटिंग हॉल से केंद्रीय पूर्व कॉनकोर्स से फार्मेसी की ओर बढ़ें (18 मी, चौड़ाई 180 सेमी) [${METRIC_DISCLAIMER}]। (needs native review)`,
    descriptionMl: `വെയ്റ്റിംഗ് ഹാളിൽ നിന്ന് പ്രധാന ഇടനാഴിയിലൂടെ ഒപി ഫാർമസിയിലേക്ക് പോകുക (18 മീ, വീതി 180 സെ.മീ) [${METRIC_DISCLAIMER}]. (needs native review)`,
  },
];

// Generate bidirectional edges
export const HOSPITAL_EDGES: MapEdge[] = [];
for (const e of RAW_EDGES) {
  HOSPITAL_EDGES.push({
    ...e,
    distanceMeters: e.lengthM,
    widthCm: e.clearWidthCm,
  });
  HOSPITAL_EDGES.push({
    from: e.to,
    to: e.from,
    lengthM: e.lengthM,
    distanceMeters: e.lengthM,
    stepFree: e.stepFree,
    clearWidthCm: e.clearWidthCm,
    widthCm: e.clearWidthCm,
    isStairOnly: e.isStairOnly,
    isNarrowDoor: e.isNarrowDoor,
    descriptionEn: e.descriptionEn,
    descriptionHi: e.descriptionHi,
    descriptionMl: e.descriptionMl,
  });
}

// ============================================================================
// Dijkstra Routing Service (C2)
// ============================================================================
export class NavigationService {
  private nodes: Record<string, MapNode>;
  private edges: MapEdge[];

  constructor(nodes = HOSPITAL_NODES, edges = HOSPITAL_EDGES) {
    this.nodes = nodes;
    this.edges = edges;
  }

  /**
   * Resolves aliases for backwards compatibility (e.g. 'entrance' -> 'kiosk', 'opd' -> 'opd1').
   */
  public resolveNodeId(id: string): string {
    if (this.nodes[id]) return id;
    if (NODE_ALIASES[id] && this.nodes[NODE_ALIASES[id]]) return NODE_ALIASES[id];
    return id;
  }

  /**
   * Pure Dijkstra Algorithm:
   * - standard route: shortest distance
   * - wheelchair route: filters edges where stepFree === true AND clearWidthCm >= 80
   * - liftOutOfService: dynamically removes lift node and edges
   * - disconnected fallback: "No step-free route found; request attendant."
   */
  public findRoute(
    rawStartId: string,
    rawEndId: string,
    requireWheelchair: boolean = false,
    liftOutOfService: boolean = false
  ): RouteResult {
    const startId = this.resolveNodeId(rawStartId);
    const endId = this.resolveNodeId(rawEndId);

    if (!this.nodes[startId]) {
      throw new Error(`Start node '${rawStartId}' does not exist in map graph.`);
    }
    if (!this.nodes[endId]) {
      throw new Error(`Destination node '${rawEndId}' does not exist in map graph.`);
    }

    // Trivial same-node route
    if (startId === endId) {
      return {
        path: [startId],
        totalDistanceMeters: 0,
        totalLengthM: 0,
        isStepFree: true,
        minWidthCm: 200,
        minClearWidthCm: 200,
        directions: {
          en: ['You have already reached your destination.'],
          hi: ['आप पहले से ही अपने गंतव्य पर हैं। (needs native review)'],
          ml: ['നിങ്ങൾ ഇതിനകം നിങ്ങളുടെ ലക്ഷ്യസ്ഥാനത്ത് എത്തിച്ചേർന്നു. (needs native review)'],
        },
        barriersEncountered: [],
      };
    }

    // If lift is out of service, disable the 'lift' node
    const disabledNodes = new Set<string>();
    if (liftOutOfService) {
      disabledNodes.add('lift');
    }

    // If start or destination is the disabled lift, route is impossible
    if (disabledNodes.has(startId) || disabledNodes.has(endId)) {
      return this.buildFallbackResult();
    }

    // Filter edges according to wheelchair constraints & disabled nodes
    const validEdges = this.edges.filter((edge) => {
      if (disabledNodes.has(edge.from) || disabledNodes.has(edge.to)) {
        return false;
      }
      if (requireWheelchair) {
        // C2: wheelchair route filters edges with stepFree: true and clearWidthCm >= 80
        if (!edge.stepFree) return false;
        if (edge.clearWidthCm < 80) return false;
      }
      return true;
    });

    // Build Adjacency List
    const adj: Record<string, { target: string; weight: number; edge: MapEdge }[]> = {};
    for (const nodeId of Object.keys(this.nodes)) {
      adj[nodeId] = [];
    }
    for (const edge of validEdges) {
      if (adj[edge.from]) {
        adj[edge.from].push({
          target: edge.to,
          weight: edge.lengthM,
          edge,
        });
      }
    }

    // Dijkstra Data Structures
    const distances: Record<string, number> = {};
    const previous: Record<string, { prevNode: string; edge: MapEdge } | null> = {};
    const unvisited = new Set<string>();

    for (const nodeId of Object.keys(this.nodes)) {
      distances[nodeId] = Infinity;
      previous[nodeId] = null;
      if (!disabledNodes.has(nodeId)) {
        unvisited.add(nodeId);
      }
    }
    distances[startId] = 0;

    while (unvisited.size > 0) {
      // Find node with minimum distance
      let currentMinNode: string | null = null;
      let minDistance = Infinity;

      for (const node of unvisited) {
        if (distances[node] < minDistance) {
          minDistance = distances[node];
          currentMinNode = node;
        }
      }

      if (!currentMinNode || minDistance === Infinity) {
        break; // All remaining nodes unreachable
      }

      if (currentMinNode === endId) {
        break; // Reached target
      }

      unvisited.delete(currentMinNode);

      for (const neighbor of adj[currentMinNode]) {
        if (!unvisited.has(neighbor.target)) continue;

        const alt = distances[currentMinNode] + neighbor.weight;
        if (alt < distances[neighbor.target]) {
          distances[neighbor.target] = alt;
          previous[neighbor.target] = {
            prevNode: currentMinNode,
            edge: neighbor.edge,
          };
        }
      }
    }

    // Check if target was reached
    if (distances[endId] === Infinity || !previous[endId]) {
      return this.buildFallbackResult();
    }

    // Reconstruct path and directions
    const path: string[] = [endId];
    const edgesInRoute: MapEdge[] = [];
    let curr: string | null = endId;

    while (curr && previous[curr]) {
      const prevInfo: { prevNode: string; edge: MapEdge } = previous[curr]!;
      edgesInRoute.unshift(prevInfo.edge);
      path.unshift(prevInfo.prevNode);
      curr = prevInfo.prevNode === startId ? null : prevInfo.prevNode;
    }

    let isStepFree = true;
    let minClearWidth = Infinity;
    const barriers: string[] = [];

    const dirEn: string[] = [];
    const dirHi: string[] = [];
    const dirMl: string[] = [];

    for (const e of edgesInRoute) {
      if (!e.stepFree) {
        isStepFree = false;
        barriers.push(`Staircase barrier between ${this.nodes[e.from].name} and ${this.nodes[e.to].name}`);
      }
      if (e.clearWidthCm < 80) {
        isStepFree = false;
        barriers.push(`Narrow doorway (${e.clearWidthCm}cm) between ${this.nodes[e.from].name} and ${this.nodes[e.to].name}`);
      }
      if (e.clearWidthCm < minClearWidth) {
        minClearWidth = e.clearWidthCm;
      }
      dirEn.push(e.descriptionEn);
      dirHi.push(e.descriptionHi);
      dirMl.push(e.descriptionMl);
    }

    return {
      path,
      totalDistanceMeters: distances[endId],
      totalLengthM: distances[endId],
      isStepFree,
      minWidthCm: minClearWidth === Infinity ? 200 : minClearWidth,
      minClearWidthCm: minClearWidth === Infinity ? 200 : minClearWidth,
      directions: {
        en: dirEn,
        hi: dirHi,
        ml: dirMl,
      },
      barriersEncountered: barriers,
    };
  }

  private buildFallbackResult(): RouteResult {
    return {
      path: [],
      totalDistanceMeters: 0,
      totalLengthM: 0,
      isStepFree: false,
      minWidthCm: 0,
      minClearWidthCm: 0,
      directions: {
        en: ['No step-free route found; request attendant.'],
        hi: ['कोई बाधा-मुक्त मार्ग नहीं मिला; सहायक का अनुरोध करें। (needs native review)'],
        ml: ['തടസ്സമില്ലാത്ത റൂട്ട് കണ്ടെത്തിയില്ല; സഹായിയെ ആവശ്യപ്പെടുക. (needs native review)'],
      },
      barriersEncountered: ['No accessible path exists under current constraints.'],
      fallbackNotice: 'No step-free route found; request attendant.',
    };
  }

  /**
   * Facility Accessibility Audit Report
   */
  public getAccessibilityAudit(): {
    totalNodes: number;
    totalEdges: number;
    stepFreeEdges: number;
    accessibilityPercentage: number;
    barrierEdges: { from: string; to: string; reason: string }[];
  } {
    const uniqueRawEdges = RAW_EDGES;
    const barriers: { from: string; to: string; reason: string }[] = [];
    let stepFreeCount = 0;

    for (const e of uniqueRawEdges) {
      if (!e.stepFree) {
        barriers.push({
          from: this.nodes[e.from]?.name || e.from,
          to: this.nodes[e.to]?.name || e.to,
          reason: 'Staircase barrier (stepped access)',
        });
      } else if (e.clearWidthCm < 80) {
        barriers.push({
          from: this.nodes[e.from]?.name || e.from,
          to: this.nodes[e.to]?.name || e.to,
          reason: `Narrow doorway (${e.clearWidthCm}cm < 80cm)`,
        });
      } else {
        stepFreeCount++;
      }
    }

    return {
      totalNodes: Object.keys(this.nodes).length,
      totalEdges: uniqueRawEdges.length,
      stepFreeEdges: stepFreeCount,
      accessibilityPercentage: Math.round((stepFreeCount / uniqueRawEdges.length) * 100),
      barrierEdges: barriers,
    };
  }
}

export const navigationService = new NavigationService();
