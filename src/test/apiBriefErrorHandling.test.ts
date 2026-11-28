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
        text: 'Patient report with age 50.',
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
});
