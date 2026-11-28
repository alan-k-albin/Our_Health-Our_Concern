import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchClinicalBrief, CLIENT_TIMEOUT_MS } from '../services/aiBrief';
import { SEED_PATIENTS, SEED_RECEIPTS } from '../data/seedData';
import { DecryptedRecordPayload } from '../types';

describe('AI Clinical Brief Timeout & Fallback Path', () => {
  const patient = SEED_PATIENTS[0];
  const receipts = SEED_RECEIPTS.filter((r) => r.patientPublicId === patient.id);
  const sampleRecords: DecryptedRecordPayload[] = [
    {
      recordId: 'REC-001',
      patientName: patient.name,
      testCode: 'LAB-CREATININE',
      testName: 'Serum Creatinine',
      reportedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
      findings: 'Serum Creatinine: 1.4 mg/dL',
      impression: 'Stable renal profile',
      prescribingDoctor: 'Dr. Varma',
      values: { creatinine: 1.4 },
    },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles client-side fetch timeout and falls back to rule-based summary', async () => {
    // Assert client-side fetch timeout is configured to 55s
    expect(CLIENT_TIMEOUT_MS).toBe(55000);

    // Simulate browser aborting after 55s timeout
    const abortError = new Error('The user aborted a request.');
    abortError.name = 'AbortError';

    const mockFetch = vi.fn().mockRejectedValue(abortError);
    vi.stubGlobal('fetch', mockFetch);

    const brief = await fetchClinicalBrief(patient, sampleRecords, receipts);

    expect(brief).toBeDefined();
    expect(brief.status).toBe('Fallback used: timeout');
    expect(brief.fallbackReason).toBe('timeout');
    expect(brief.notice).toContain('Rule-based summary (AI unavailable)');
    expect(brief.notice).toContain('Clinician decides');
    expect(Array.isArray(brief.chronic_conditions_allergies)).toBe(true);
    expect(Array.isArray(brief.lab_trends)).toBe(true);
    expect(Array.isArray(brief.recent_scans)).toBe(true);
    expect(Array.isArray(brief.duplicate_warnings)).toBe(true);
  });

  it('handles server-side 502 timeout response and falls back to rule-based summary', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({
        error: 'Clinical brief generation failed',
        reason: 'timeout',
        upstream_status: 504,
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const brief = await fetchClinicalBrief(patient, sampleRecords, receipts);

    expect(brief).toBeDefined();
    expect(brief.status).toBe('Fallback used: timeout');
    expect(brief.fallbackReason).toBe('timeout');
    expect(brief.notice).toContain('Rule-based summary (AI unavailable)');
  });

  it('handles server-side not_configured response and falls back to rule-based summary', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({
        error: 'Clinical brief service unavailable',
        reason: 'not_configured',
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const brief = await fetchClinicalBrief(patient, sampleRecords, receipts);

    expect(brief).toBeDefined();
    expect(brief.status).toBe('Fallback used: not_configured');
    expect(brief.fallbackReason).toBe('not_configured');
    expect(brief.notice).toContain('Rule-based summary (AI unavailable)');
  });
});
