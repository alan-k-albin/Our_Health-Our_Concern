export type TraceEventType =
  | 'RECEIPTS_VERIFIED'
  | 'DUPLICATE_CHECK'
  | 'SESSION_DECRYPTED'
  | 'AI_REQUEST_STARTED'
  | 'AI_REQUEST_FINISHED'
  | 'AI_REQUEST_FALLBACK'
  | 'TREND_FINDINGS_COMPUTED'
  | 'QUEUE_EVENT'
  | 'DISPENSE_EVENT';

export interface TraceEvent {
  id: string;
  timestamp: string;
  type: TraceEventType;
  payload: Record<string, string | number | boolean>;
  summary: string;
}

class LiveTraceService {
  private events: TraceEvent[] = [];
  private listeners: Set<(event: TraceEvent) => void> = new Set();
  private maxEvents = 100;

  public emit(type: TraceEventType, rawPayload: Record<string, any>): TraceEvent {
    // SECURITY & PRIVACY GUARD: Strictly strip all names, IDs, and clinical narrative text
    const sanitizedPayload: Record<string, string | number | boolean> = {};

    for (const [k, v] of Object.entries(rawPayload)) {
      // Exclude forbidden keys
      const lower = k.toLowerCase();
      if (
        lower.includes('name') ||
        lower.includes('id') ||
        lower.includes('finding') ||
        lower.includes('impression') ||
        lower.includes('allergy') ||
        lower.includes('doctor') ||
        lower.includes('phone')
      ) {
        continue;
      }
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        sanitizedPayload[k] = v;
      }
    }

    let summary = '';
    switch (type) {
      case 'RECEIPTS_VERIFIED':
        summary = `Verified ${rawPayload.validCount ?? 0}/${rawPayload.totalCount ?? 0} offline ECDSA P-256 signatures`;
        break;
      case 'DUPLICATE_CHECK':
        summary = rawPayload.isDuplicate
          ? `Duplicate check: Prior result available for ${rawPayload.testCode ?? 'Test'} within ${rawPayload.recencyDays ?? 0}d window`
          : `Duplicate check: No recent verified receipt found for ${rawPayload.testCode ?? 'Test'}`;
        break;
      case 'SESSION_DECRYPTED':
        summary = `In-memory decryption active: ${rawPayload.recordCount ?? 0} records, TTL ${rawPayload.ttlSeconds ?? 600}s`;
        break;
      case 'AI_REQUEST_STARTED':
        summary = `AI Brief request started (minimized payload, 0 PII)`;
        break;
      case 'AI_REQUEST_FINISHED':
        summary = `AI Brief completed in ${rawPayload.latencyMs ?? 0}ms (source: ${rawPayload.source ?? 'gemini'})`;
        break;
      case 'AI_REQUEST_FALLBACK':
        summary = `AI Brief fallback engaged: ${rawPayload.fallbackReason || rawPayload.reason || 'not_configured'} (${rawPayload.latencyMs ?? 0}ms)`;
        break;
      case 'TREND_FINDINGS_COMPUTED':
        summary = `Deterministic trend engine: ${rawPayload.analyteCount ?? 0} analytes evaluated, ${rawPayload.flaggedCount ?? 0} sustained drift flags`;
        break;
      case 'QUEUE_EVENT':
        summary = `Queue ${rawPayload.action ?? 'update'} in ${rawPayload.department ?? 'OPD'}`;
        break;
      case 'DISPENSE_EVENT':
        summary = `Pharmacy dispensed ${rawPayload.itemCount ?? 0} medication items`;
        break;
      default:
        summary = `Event: ${type}`;
    }

    const event: TraceEvent = {
      id: `trace-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      timestamp: new Date().toISOString(),
      type,
      payload: sanitizedPayload,
      summary,
    };

    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events = this.events.slice(0, this.maxEvents);
    }

    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // ignore
      }
    });

    return event;
  }

  public getEvents(): TraceEvent[] {
    return [...this.events];
  }

  public subscribe(listener: (event: TraceEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public clear(): void {
    this.events = [];
  }
}

export const liveTraceService = new LiveTraceService();
