import type { ApiErrorPayload, QueryParams } from '../types/domain';
import { API_BASE_URL } from './config';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors?: Record<string, string>;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = payload.status;
    this.code = payload.code;
    this.fieldErrors = payload.fieldErrors;
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Registers a callback invoked when a protected API endpoint returns HTTP 401
 * so AuthProvider can immediately clear stale user state on session expiry.
 */
export function registerUnauthorizedHandler(handler: UnauthorizedHandler | null): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function buildQueryString(params?: QueryParams & Record<string, string | number | boolean | undefined>): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const str = searchParams.toString();
  return str ? `?${str}` : '';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  params?: QueryParams & Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/**
 * Centralized Spring Boot REST API client.
 * - Uses HttpOnly cookie sessions (credentials: 'include')
 * - Attaches X-XSRF-TOKEN header on state-changing requests for Spring Security CSRF protection
 * - Supports AbortSignal for cancelling obsolete requests
 * - Normalizes API errors into human-readable ApiClientError instances
 */
export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, params, signal, headers = {} } = options;
  const url = `${API_BASE_URL}${endpoint}${buildQueryString(params)}`;

  const reqHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  if (method !== 'GET') {
    const csrfToken = readCsrfCookie();
    if (csrfToken) {
      reqHeaders['X-XSRF-TOKEN'] = csrfToken;
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_UNAVAILABLE',
      message: `Unable to reach the READORA Spring Boot API at ${API_BASE_URL}. Ensure the Java backend server is running and CORS is configured.`,
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const parsed = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    if (response.status === 401 && !endpoint.startsWith('/auth/')) {
      unauthorizedHandler?.();
    }

    const fallbackMessages: Record<number, string> = {
      400: 'The submitted data could not be validated. Please review the form fields.',
      401: 'Your institutional session has expired or credentials are invalid. Please sign in again.',
      403: 'You do not have permission to perform this operation.',
      404: 'The requested library record could not be found.',
      409: 'This action conflicts with the current library state (for example, an overlapping seat booking or duplicate reservation).',
      500: 'The READORA server encountered an unexpected error. Please try again shortly.',
    };

    throw new ApiClientError({
      status: response.status,
      code: parsed?.code || `HTTP_${response.status}`,
      message: parsed?.message || fallbackMessages[response.status] || `Request failed (${response.status}).`,
      fieldErrors: parsed?.fieldErrors,
      timestamp: parsed?.timestamp,
    });
  }

  return parsed as T;
}
