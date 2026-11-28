import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import handler from '../../api/brief';

describe('api/brief error handling and upstream_status', () => {
  const originalEnv = process.env;
  let consoleErrorSpy: any;

  beforeEach(() => {
    process.env = { ...originalEnv, GEMINI_API_KEY: 'test-api-key-12345' };
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  function createMockRes() {
    const res: any = {
      statusCode: 200,
      headers: {},
      body: null,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(data: any) {
        this.body = data;
        return this;
      },
      setHeader(name: string, value: string) {
        this.headers[name] = value;
        return this;
      },
    };
    return res;
  }

  it('logs Gemini error with console.error and returns upstream_status in 502 body on 403', async () => {
    const geminiErrorMessage = 'API key not valid. Please pass a valid API key.';
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => ({
        error: {
          code: 403,
          message: geminiErrorMessage,
          status: 'PERMISSION_DENIED',
        },
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const req: any = {
      method: 'POST',
      body: {
        text: 'Patient report with age 50 and hemoglobin 13.5.',
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({
      error: 'Clinical brief generation failed',
      reason: 'invalid_key',
      upstream_status: 403,
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[api/brief] Gemini error',
      403,
      geminiErrorMessage
    );
  });

  it('logs Gemini error with console.error and returns upstream_status in 502 body on 404', async () => {
    const geminiErrorMessage = 'models/gemini-unsupported is not found';
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({
        error: {
          code: 404,
          message: geminiErrorMessage,
          status: 'NOT_FOUND',
        },
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const req: any = {
      method: 'POST',
      body: {
        text: 'Patient report with age 50 and HbA1c 7.5.',
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({
      error: 'Clinical brief generation failed',
      reason: 'model_error',
      upstream_status: 404,
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[api/brief] Gemini error',
      404,
      geminiErrorMessage
    );
  });

  it('logs Gemini error and returns quota_exceeded on 429', async () => {
    const geminiErrorMessage = 'Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests';
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      json: async () => ({
        error: {
          code: 429,
          message: geminiErrorMessage,
          status: 'RESOURCE_EXHAUSTED',
        },
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const req: any = {
      method: 'POST',
      body: {
        text: 'Patient report with age 50 and HbA1c 7.5.',
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({
      error: 'Clinical brief generation failed',
      reason: 'quota_exceeded',
      upstream_status: 429,
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[api/brief] Gemini error',
      429,
      geminiErrorMessage
    );
  });

  it('logs Gemini error and returns quota_exceeded on 503 high demand', async () => {
    const geminiErrorMessage = 'This model is currently experiencing high demand. Spikes in demand are usually temporary.';
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Service Unavailable',
      json: async () => ({
        error: {
          code: 503,
          message: geminiErrorMessage,
          status: 'UNAVAILABLE',
        },
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const req: any = {
      method: 'POST',
      body: {
        text: 'Patient report with age 50 and HbA1c 7.5.',
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(502);
    expect(res.body).toEqual({
      error: 'Clinical brief generation failed',
      reason: 'quota_exceeded',
      upstream_status: 503,
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '[api/brief] Gemini error',
      503,
      geminiErrorMessage
    );
  });

  it('attempts fallback to gemini-3.5-flash-lite when configured model returns 429 quota error', async () => {
    process.env.GEMINI_MODEL = 'gemini-flash-latest';
    const validJsonOutput = JSON.stringify({
      chronic_conditions_allergies: ['[Lab, ~10d ago] Diabetes'],
      lab_trends: ['[Lab, ~10d ago] HbA1c 7.5'],
      recent_scans: ['[Imaging, ~20d ago] Normal scan'],
      duplicate_warnings: [],
      explanation: 'Findings show age 50.',
      suggested_questions: ['Follow up'],
      notice: 'Clinician decides. Decision-support only, no diagnosis. AI output not clinically validated.',
    });

    const mockFetch = vi.fn()
      // First call with gemini-flash-latest fails with 429
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: 'Too Many Requests',
        json: async () => ({
          error: { code: 429, message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED' },
        }),
      })
      // Second call with gemini-3.5-flash-lite succeeds with 200 OK
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: validJsonOutput }],
              },
            },
          ],
        }),
      });
    vi.stubGlobal('fetch', mockFetch);

    const req: any = {
      method: 'POST',
      body: {
        text: 'Patient report with age 50 and HbA1c 7.5.',
      },
    };
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.chronic_conditions_allergies).toEqual(['[Lab, ~10d ago] Diabetes']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[0][0]).toContain('gemini-flash-latest');
    expect(mockFetch.mock.calls[1][0]).toContain('gemini-3.5-flash-lite');
  });
});
