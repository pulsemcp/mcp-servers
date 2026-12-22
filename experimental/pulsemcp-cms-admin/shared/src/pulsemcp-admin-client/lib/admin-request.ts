import { adminFetch } from './admin-fetch.js';

export interface ErrorBody {
  error?: string;
  errors?: string[];
}

/** Parse a JSON body, or undefined when the body is not JSON (e.g. a WAF page). */
export async function readJson<T>(response: Response): Promise<T | undefined> {
  return (await response.json().catch(() => undefined)) as T | undefined;
}

/**
 * Redirects are not followed: the admin app answers an unauthenticated request
 * with a redirect to its login page, and fetch would carry X-API-Key along to
 * the new location.
 *
 * A failed request is reported by its code only. The original message can quote
 * a malformed header value, which would put the API key in tool output.
 */
export async function request(action: string, url: URL, init: RequestInit): Promise<Response> {
  try {
    return await adminFetch(url, { ...init, redirect: 'manual' });
  } catch (error) {
    const code = (error as { cause?: { code?: string } }).cause?.code;
    throw new Error(
      `Failed to ${action}: the request to ${url.host} could not be sent or got no answer (${code ?? 'check the network and that the API key has no stray characters'})`
    );
  }
}

/**
 * Error for any status the caller does not handle itself.
 * @param endpoints - What the endpoints are for, named when the host lacks them
 */
export function unexpectedStatus(
  endpoints: string,
  action: string,
  response: Response,
  body: ErrorBody | undefined
): Error {
  const detail = body?.error;
  if (response.status >= 300 && response.status < 400) {
    return new Error(`Failed to ${action}: unexpected redirect (${response.status})`);
  }
  switch (response.status) {
    case 401:
      return new Error(detail ?? 'Invalid API key');
    case 403:
      return new Error(detail ?? 'Forbidden: 403');
    case 404:
      return new Error(
        `Failed to ${action}: this admin host does not have the ${endpoints} endpoints`
      );
    case 429:
      return new Error(detail ?? 'Rate limit exceeded. Wait a minute and try again.');
    default:
      return new Error(`Failed to ${action}: ${response.status} ${response.statusText}`);
  }
}
