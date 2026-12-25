import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const REQUIRED_TABLES = [
  'workers',
  'worker_tasks',
  'worker_earnings',
  'task_logs',
  'automation_settings',
] as const;

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

function isValidSupabaseUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus(): {
  configured: boolean;
  error?: string;
} {
  const url = process.env.SUPABASE_URL?.trim() || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

  if (!url && !serviceRoleKey) {
    return {
      configured: false,
      error: 'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not configured.',
    };
  }
  if (!url) {
    return {
      configured: false,
      error: 'SUPABASE_URL is not configured.',
    };
  }
  if (!isValidSupabaseUrl(url)) {
    return {
      configured: false,
      error: 'SUPABASE_URL must be a valid http(s) URL.',
    };
  }
  if (!serviceRoleKey) {
    return {
      configured: false,
      error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server for locked-down RLS access.',
    };
  }

  return { configured: true };
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    return null;
  }

  const url = process.env.SUPABASE_URL!.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  const fingerprint = crypto
    .createHash('sha256')
    .update(`${url}::${serviceRoleKey}`)
    .digest('hex');

  if (!cachedClient || cachedKey !== fingerprint) {
    cachedClient = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedKey = fingerprint;
  }

  return cachedClient;
}

export async function checkSupabaseHealth(): Promise<{
  ok: boolean;
  error?: string;
  supabase_url?: string;
  project_ref?: string;
  tables?: Record<string, { ok: boolean; count?: number; error?: string }>;
}> {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    return { ok: false, error: status.error };
  }

  let supabaseUrl: string | undefined;
  let projectRef: string | undefined;
  try {
    const parsed = new URL(process.env.SUPABASE_URL!.trim());
    supabaseUrl = parsed.origin;
    const match = parsed.hostname.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    if (match) projectRef = match[1];
  } catch {
    // ignore
  }

  const client = getSupabaseAdmin();
  if (!client) {
    return {
      ok: false,
      error: 'Failed to initialize Supabase client.',
      supabase_url: supabaseUrl,
      project_ref: projectRef,
    };
  }

  const tableResults: Record<string, { ok: boolean; count?: number; error?: string }> = {};
  let allOk = true;
  let firstError: string | undefined;

  for (const table of REQUIRED_TABLES) {
    try {
      const { count, error } = await client
        .from(table)
        .select('*', { count: 'exact' })
        .limit(0);

      if (error) {
        allOk = false;
        const message =
          error.code === '42P01' || error.code === 'PGRST205'
            ? `Table "${table}" missing — run supabase/schema.sql in Supabase SQL Editor`
            : error.message;
        tableResults[table] = { ok: false, error: message };
        if (!firstError) firstError = message;
      } else {
        tableResults[table] = { ok: true, count: count ?? 0 };
      }
    } catch (err) {
      allOk = false;
      const message = err instanceof Error ? err.message : `Failed checking table "${table}"`;
      tableResults[table] = { ok: false, error: message };
      if (!firstError) firstError = message;
    }
  }

  // Also check additive columns on existing worker_tasks
  if (tableResults.worker_tasks?.ok) {
    const { error: colErr } = await client
      .from('worker_tasks')
      .select('assigned_worker_id, retry_count, last_error')
      .limit(0);

    if (colErr && (colErr.code === '42703' || colErr.code === 'PGRST204')) {
      allOk = false;
      const message =
        'worker_tasks is missing automation columns (assigned_worker_id, retry_count, last_error) — run supabase/schema.sql';
      tableResults.worker_tasks = { ...tableResults.worker_tasks, ok: false, error: message };
      if (!firstError) firstError = message;
    }
  }

  return {
    ok: allOk,
    error: allOk ? undefined : firstError,
    supabase_url: supabaseUrl,
    project_ref: projectRef,
    tables: tableResults,
  };
}
