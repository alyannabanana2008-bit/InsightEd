// Minimal Supabase client over fetch. Every data call uses the signed-in
// teacher's own token, so row-level security applies. No service role key.

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function config() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new HttpError(500, 'SUPABASE_URL and SUPABASE_ANON_KEY must be set in .env');
  return { url, key };
}

async function call(path: string, token: string | null, init: RequestInit = {}): Promise<any> {
  const { url, key } = config();
  const res = await fetch(url + path, {
    ...init,
    headers: {
      apikey: key,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = data?.error_description || data?.msg || data?.message || 'Database request failed.';
    throw new HttpError(res.status, message);
  }
  return data;
}

const returning = { Prefer: 'return=representation' };

export const db = (token: string) => ({
  select: (table: string, query: string): Promise<any[]> => call(`/rest/v1/${table}?${query}`, token),
  insert: (table: string, row: unknown): Promise<any[]> =>
    call(`/rest/v1/${table}`, token, { method: 'POST', headers: returning, body: JSON.stringify(row) }),
  update: (table: string, query: string, patch: unknown): Promise<any[]> =>
    call(`/rest/v1/${table}?${query}`, token, { method: 'PATCH', headers: returning, body: JSON.stringify(patch) }),
  remove: (table: string, query: string): Promise<any[]> =>
    call(`/rest/v1/${table}?${query}`, token, { method: 'DELETE', headers: returning }),
  rpc: (fn: string, args: unknown) =>
    call(`/rest/v1/rpc/${fn}`, token, { method: 'POST', body: JSON.stringify(args) }),
});

export const auth = {
  token: (grant: 'password' | 'refresh_token', body: unknown) =>
    call(`/auth/v1/token?grant_type=${grant}`, null, { method: 'POST', body: JSON.stringify(body) }),
  user: (token: string): Promise<{ id: string }> => call('/auth/v1/user', token),
};
