import type {
  DeletedUserAccount,
  ListUsersParams,
  UserAccount,
  UserAccountsResponse,
} from '../../types.js';
import { readJson, request, unexpectedStatus, type ErrorBody } from './admin-request.js';

const ENDPOINTS = 'user account';

function headers(apiKey: string): Record<string, string> {
  return { 'X-API-Key': apiKey, Accept: 'application/json' };
}

/** Turn a failed response into an error that says what to do about it. */
async function failure(action: string, response: Response, id?: number): Promise<Error> {
  const body = await readJson<ErrorBody>(response);
  if (response.status === 403) {
    return new Error(
      `Not allowed to ${action} (403): ${body?.error ?? 'no reason was given, so Cloudflare may have blocked the request'}. The user account endpoints need a Full Access key from an admin tenant.`
    );
  }
  if (response.status === 404 && id !== undefined) {
    // The API may answer a missing user and a missing endpoint alike, so say both.
    return new Error(
      `Failed to ${action} (404): there is no user ${id}, or this admin host does not have the user account endpoints.`
    );
  }
  if (response.status === 422) {
    const reasons = body?.errors?.join('; ') ?? body?.error ?? 'no reason was given';
    return new Error(`The API refused to ${action} (422): ${reasons}`);
  }
  return unexpectedStatus(ENDPOINTS, action, response, body);
}

/** GET /api/users */
export async function getUserAccounts(
  apiKey: string,
  baseUrl: string,
  params: ListUsersParams = {}
): Promise<UserAccountsResponse> {
  const action = 'list users';
  const url = new URL('/api/users', baseUrl);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }

  const response = await request(action, url, { method: 'GET', headers: headers(apiKey) });
  if (!response.ok) {
    throw await failure(action, response);
  }
  const body = await readJson<UserAccountsResponse>(response);
  if (!Array.isArray(body?.data)) {
    throw new Error(`Failed to ${action}: the response was not in the expected format`);
  }
  return body;
}

/** GET /api/users/:id */
export async function getUserAccount(
  apiKey: string,
  baseUrl: string,
  id: number
): Promise<UserAccount> {
  const action = `get user ${id}`;
  const url = new URL(`/api/users/${id}`, baseUrl);

  const response = await request(action, url, { method: 'GET', headers: headers(apiKey) });
  if (!response.ok) {
    throw await failure(action, response, id);
  }
  const body = await readJson<UserAccount>(response);
  if (body?.id !== id) {
    throw new Error(`Failed to ${action}: the response was not in the expected format`);
  }
  return body;
}

/** POST /api/users/:id/disable or /enable */
export async function setUserAccountDisabled(
  apiKey: string,
  baseUrl: string,
  id: number,
  disabled: boolean
): Promise<UserAccount> {
  const verb = disabled ? 'disable' : 'enable';
  const action = `${verb} user ${id}`;
  const url = new URL(`/api/users/${id}/${verb}`, baseUrl);

  const response = await request(action, url, { method: 'POST', headers: headers(apiKey) });
  if (!response.ok) {
    throw await failure(action, response, id);
  }
  const body = await readJson<UserAccount>(response);
  // Never report an account as disabled (or enabled) unless the API says it is.
  if (body?.id !== id || body.disabled_at === undefined || !!body.disabled_at !== disabled) {
    throw new Error(
      `The API accepted the request to ${action}, but its answer does not show the account as ${verb}d. Check with get_user.`
    );
  }
  return body;
}

const MAY_BE_DELETED = 'It may be deleted: check with get_user before doing anything else.';

/** DELETE /api/users/:id. Cannot be undone. */
export async function deleteUserAccount(
  apiKey: string,
  baseUrl: string,
  id: number
): Promise<DeletedUserAccount> {
  const action = `delete user ${id}`;
  const url = new URL(`/api/users/${id}`, baseUrl);

  let response: Response;
  try {
    response = await request(action, url, { method: 'DELETE', headers: headers(apiKey) });
  } catch (error) {
    throw new Error(`${(error as Error).message}. ${MAY_BE_DELETED}`);
  }
  if (!response.ok) {
    const error = await failure(action, response, id);
    // A gateway can fail after the app has already done the work.
    throw response.status >= 500 ? new Error(`${error.message}. ${MAY_BE_DELETED}`) : error;
  }
  const body = await readJson<DeletedUserAccount>(response);
  if (body?.id !== id) {
    throw new Error(
      `The API accepted the request to ${action}, but its answer does not name that account. ${MAY_BE_DELETED}`
    );
  }
  return body;
}
