import {
  AnalyzeResponseSchema,
  ApiErrorResponseSchema,
  HealthResponseSchema,
  type AnalyzeResponse,
  type HealthResponse,
} from '@shared/schemas';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export async function fetchApiHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const parsed = HealthResponseSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function submitProjectRequest(requestText: string): Promise<AnalyzeResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ requestText }),
    });
  } catch {
    throw new ApiClientError(
      import.meta.env.DEV
        ? 'Unable to reach the BriefReady API. Start the backend server (npm run dev:server) and try again.'
        : 'Unable to reach the BriefReady service right now. Please wait a moment and try again.',
      0,
      'network_error'
    );
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const parsedError = ApiErrorResponseSchema.safeParse(data);
    if (parsedError.success) {
      throw new ApiClientError(
        parsedError.data.error,
        res.status,
        parsedError.data.code
      );
    }
    throw new ApiClientError(
      `Analysis request failed (${res.status}).`,
      res.status,
      'request_failed'
    );
  }

  const parsedResponse = AnalyzeResponseSchema.safeParse(data);
  if (!parsedResponse.success) {
    throw new ApiClientError(
      'Server returned an unexpected response shape.',
      502,
      'invalid_response'
    );
  }

  return parsedResponse.data;
}
