import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  checkSupabaseHealth,
  getSupabaseAdmin,
  getSupabaseConfigStatus,
} from './server/supabase.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type WorkerStatus = 'Active' | 'Pending' | 'Failed' | 'Disabled';
type LogLevel = 'info' | 'success' | 'warn' | 'error';

const VALID_WORKER_STATUSES: ReadonlySet<string> = new Set([
  'Active',
  'Pending',
  'Failed',
  'Disabled',
]);

const VALID_PLATFORMS: ReadonlySet<string> = new Set([
  'instagram',
  'tiktok',
  'youtube',
  'x',
]);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

function requireSupabase(res: Response): SupabaseClient | null {
  const client = getSupabaseAdmin();
  if (!client) {
    const status = getSupabaseConfigStatus();
    res.status(503).json({
      error: status.error || 'Supabase is not configured.',
    });
    return null;
  }
  return client;
}

function mapSupabaseError(error: { code?: string; message?: string }, fallback: string): {
  status: number;
  message: string;
} {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return {
      status: 503,
      message: 'Required Supabase tables are missing. Run supabase/schema.sql in your Supabase SQL Editor.',
    };
  }
  if (error.code === '42703' || error.code === 'PGRST204') {
    return {
      status: 503,
      message:
        'Supabase column missing (run supabase/schema.sql in your Supabase SQL Editor to add automation columns).',
    };
  }
  if (error.code === '23505') {
    return {
      status: 409,
      message: 'A record with the same unique key already exists.',
    };
  }
  if (error.code === '22P02') {
    return {
      status: 400,
      message: 'Invalid identifier or input format.',
    };
  }
  return {
    status: 500,
    message: error.message || fallback,
  };
}

function formatTaskRow(row: Record<string, unknown>) {
  return {
    id: row.id,
    external_task_id: row.provider_order_id || row.id,
    service_id: row.provider_service_id ?? null,
    title: row.title ?? null,
    description: row.description ?? null,
    platform: row.category || row.provider || 'instagram',
    target_url: row.provider_url || '',
    status: row.status || 'queued',
    assigned_worker_id: row.assigned_worker_id ?? null,
    retry_count: Number(row.retry_count ?? 0),
    reward: Number(row.provider_reward ?? row.reward ?? 0),
    last_error: row.last_error ?? null,
    provider: row.provider ?? null,
    provider_account: row.provider_account ?? null,
    provider_reported_at: row.provider_reported_at ?? null,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

async function writeTaskLog(
  supabase: SupabaseClient,
  level: LogLevel,
  source: string,
  message: string,
  extra?: { worker_id?: string | null; task_id?: string | null; metadata?: Record<string, unknown> }
): Promise<void> {
  try {
    await supabase.from('task_logs').insert({
      level,
      source,
      message,
      worker_id: extra?.worker_id ?? null,
      task_id: extra?.task_id ?? null,
      metadata: extra?.metadata ?? {},
    });
  } catch (err) {
    console.warn('Failed to persist task_log entry:', err);
  }
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// GET /api/diagnostics
app.get('/api/diagnostics', async (_req: Request, res: Response) => {
  const supabaseHealth = await checkSupabaseHealth();
  const hasPrSocialKey = Boolean(process.env.PRSOCIAL_API_KEY?.trim());
  const hasPrSocialUrl = Boolean(process.env.PRSOCIAL_API_URL?.trim());

  const prsocialHealth = hasPrSocialKey
    ? {
        ok: false,
        error: hasPrSocialUrl
          ? 'PR.SOCIAL API client is pending Step 2 (waiting for official endpoint verification).'
          : 'PRSOCIAL_API_URL is not configured.',
      }
    : { ok: false, error: 'PRSOCIAL_API_KEY not configured' };

  const prsocialAuth = hasPrSocialKey
    ? {
        ok: false,
        error: 'PR.SOCIAL authentication probe is pending Step 2 integration.',
      }
    : { ok: false, error: 'Set PRSOCIAL_API_KEY in server environment' };

  res.json({
    timestamp: new Date().toISOString(),
    prsocial_health: prsocialHealth,
    prsocial_auth: prsocialAuth,
    supabase: supabaseHealth,
  });
});

// GET /api/workers
app.get('/api/workers', async (_req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { data, error } = await supabase
    .from('workers')
    .select(
      'id, username, platform, credential_ref, status, completed_tasks, total_earnings, created_at, updated_at'
    )
    .order('created_at', { ascending: false });

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to load workers from Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  res.json({ workers: data ?? [] });
});

// POST /api/workers
app.post('/api/workers', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const body = (req.body ?? {}) as Record<string, unknown>;
  if ('password' in body && body.password) {
    res.status(400).json({
      error: 'Plaintext passwords are never accepted or stored. Use a non-secret vault reference instead.',
    });
    return;
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const platform =
    typeof body.platform === 'string' && VALID_PLATFORMS.has(body.platform)
      ? body.platform
      : 'instagram';
  const status =
    typeof body.status === 'string' && VALID_WORKER_STATUSES.has(body.status)
      ? (body.status as WorkerStatus)
      : 'Active';
  const credentialRef =
    typeof body.credential_ref === 'string' && body.credential_ref.trim().length > 0
      ? body.credential_ref.trim().slice(0, 255)
      : null;

  if (!username) {
    res.status(400).json({ error: 'Worker username is required.' });
    return;
  }
  if (username.length > 120) {
    res.status(400).json({ error: 'Worker username must be 120 characters or fewer.' });
    return;
  }

  const { data, error } = await supabase
    .from('workers')
    .insert({
      username,
      platform,
      credential_ref: credentialRef,
      status,
    })
    .select(
      'id, username, platform, credential_ref, status, completed_tasks, total_earnings, created_at, updated_at'
    )
    .single();

  if (error) {
    if (error.code === '23505') {
      res.status(409).json({ error: `Worker @${username} already exists on ${platform}.` });
      return;
    }
    const mapped = mapSupabaseError(error, 'Failed to create worker in Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  await writeTaskLog(
    supabase,
    'success',
    'workers',
    `Added worker account @${data.username} (${data.platform}).`,
    { worker_id: data.id }
  );
  res.status(201).json({ worker: data });
});

// PATCH /api/workers/:id
app.patch('/api/workers/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { id } = req.params;
  if (!isUuid(id)) {
    res.status(400).json({ error: 'Invalid worker ID.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  if ('password' in body && body.password) {
    res.status(400).json({
      error: 'Plaintext passwords are never accepted or stored.',
    });
    return;
  }

  const updates: Record<string, unknown> = {};

  if (typeof body.status === 'string') {
    if (!VALID_WORKER_STATUSES.has(body.status)) {
      res.status(400).json({ error: 'Invalid worker status.' });
      return;
    }
    updates.status = body.status as WorkerStatus;
  }

  if (typeof body.platform === 'string') {
    if (!VALID_PLATFORMS.has(body.platform)) {
      res.status(400).json({ error: 'Invalid platform.' });
      return;
    }
    updates.platform = body.platform;
  }

  if (body.credential_ref === null || typeof body.credential_ref === 'string') {
    updates.credential_ref =
      typeof body.credential_ref === 'string' && body.credential_ref.trim().length > 0
        ? body.credential_ref.trim().slice(0, 255)
        : null;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'No valid fields provided for update.' });
    return;
  }

  const { data, error } = await supabase
    .from('workers')
    .update(updates)
    .eq('id', id)
    .select(
      'id, username, platform, credential_ref, status, completed_tasks, total_earnings, created_at, updated_at'
    )
    .maybeSingle();

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to update worker in Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  if (!data) {
    res.status(404).json({ error: 'Worker not found.' });
    return;
  }

  await writeTaskLog(
    supabase,
    'info',
    'workers',
    `Updated @${data.username} (${data.status}).`,
    { worker_id: data.id }
  );
  res.json({ worker: data });
});

// DELETE /api/workers/:id
app.delete('/api/workers/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { id } = req.params;
  if (!isUuid(id)) {
    res.status(400).json({ error: 'Invalid worker ID.' });
    return;
  }

  const { data, error } = await supabase
    .from('workers')
    .delete()
    .eq('id', id)
    .select('id, username')
    .maybeSingle();

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to delete worker from Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  if (!data) {
    res.status(404).json({ error: 'Worker not found.' });
    return;
  }

  await writeTaskLog(supabase, 'warn', 'workers', `Removed worker account @${data.username}.`);
  res.json({ ok: true });
});

// GET /api/tasks (reads existing Supabase worker_tasks schema directly)
app.get('/api/tasks', async (_req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { data, error } = await supabase
    .from('worker_tasks')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to load tasks from Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  res.json({ tasks: (data ?? []).map((row) => formatTaskRow(row as Record<string, unknown>)) });
});

// POST /api/tasks/:id/assign
app.post('/api/tasks/:id/assign', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { id } = req.params;
  if (!isUuid(id)) {
    res.status(400).json({ error: 'Invalid task ID.' });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const workerId = body.worker_id;
  if (!isUuid(workerId)) {
    res.status(400).json({ error: 'Valid worker_id is required.' });
    return;
  }

  const { data: worker, error: workerError } = await supabase
    .from('workers')
    .select('id, username, status')
    .eq('id', workerId)
    .maybeSingle();

  if (workerError) {
    const mapped = mapSupabaseError(workerError, 'Failed to verify worker.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }
  if (!worker) {
    res.status(404).json({ error: 'Selected worker not found.' });
    return;
  }

  const { data: task, error: taskError } = await supabase
    .from('worker_tasks')
    .update({
      assigned_worker_id: worker.id,
      status: 'assigned',
    })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (taskError) {
    const mapped = mapSupabaseError(taskError, 'Failed to assign task.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }
  if (!task) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  const formatted = formatTaskRow(task as Record<string, unknown>);
  await writeTaskLog(
    supabase,
    'info',
    'tasks',
    `Assigned task ${String(formatted.external_task_id)} to @${worker.username}.`,
    { worker_id: worker.id, task_id: String(formatted.id) }
  );
  res.json({ task: formatted });
});

// POST /api/tasks/:id/retry
app.post('/api/tasks/:id/retry', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { id } = req.params;
  if (!isUuid(id)) {
    res.status(400).json({ error: 'Invalid task ID.' });
    return;
  }

  const [{ data: existing, error: fetchError }, { data: settings }] = await Promise.all([
    supabase
      .from('worker_tasks')
      .select('id, provider_order_id, retry_count, assigned_worker_id')
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('automation_settings')
      .select('max_retries')
      .eq('id', 1)
      .maybeSingle(),
  ]);

  if (fetchError) {
    const mapped = mapSupabaseError(fetchError, 'Failed to load task for retry.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }

  const maxRetries = Number(settings?.max_retries ?? 3);
  if (Number(existing.retry_count || 0) >= maxRetries) {
    res.status(409).json({
      error: `Task ${existing.provider_order_id || existing.id} has reached the max retry limit (${maxRetries}).`,
    });
    return;
  }

  const nextRetry = Number(existing.retry_count || 0) + 1;
  const { data: task, error: updateError } = await supabase
    .from('worker_tasks')
    .update({
      retry_count: nextRetry,
      status: 'retry',
    })
    .eq('id', id)
    .select('*')
    .single();

  if (updateError) {
    const mapped = mapSupabaseError(updateError, 'Failed to queue task retry.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const formatted = formatTaskRow(task as Record<string, unknown>);
  await writeTaskLog(
    supabase,
    'warn',
    'tasks',
    `Queued retry #${nextRetry} for task ${String(formatted.external_task_id)}.`,
    { worker_id: formatted.assigned_worker_id as string | null, task_id: String(formatted.id) }
  );
  res.json({ task: formatted });
});

// GET /api/earnings (reads existing Supabase worker_earnings table directly)
app.get('/api/earnings', async (_req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { data, error } = await supabase
    .from('worker_earnings')
    .select('id, worker_id, submission_id, amount, entry_type, description, created_at')
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to load earnings from Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  const earnings = (data ?? []).map((row) => ({
    id: row.id,
    worker_id: row.worker_id,
    task_id: row.submission_id,
    amount: Number(row.amount || 0),
    currency: 'USD',
    entry_type: row.entry_type,
    description: row.description,
    recorded_at: row.created_at,
  }));

  res.json({ earnings });
});

// GET /api/logs
app.get('/api/logs', async (_req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { data, error } = await supabase
    .from('task_logs')
    .select('id, level, source, message, worker_id, task_id, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to load logs from Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  res.json({ logs: data ?? [] });
});

// GET /api/automation
app.get('/api/automation', async (_req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const { data, error } = await supabase
    .from('automation_settings')
    .select('id, auto_fetch_enabled, max_retries, poll_interval_seconds, last_sync_at, updated_at')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to load automation settings from Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  res.json({
    settings: data ?? {
      id: 1,
      auto_fetch_enabled: false,
      max_retries: 3,
      poll_interval_seconds: 60,
      last_sync_at: null,
      updated_at: null,
    },
  });
});

// PATCH /api/automation
app.patch('/api/automation', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const body = (req.body ?? {}) as Record<string, unknown>;
  const updates: Record<string, unknown> = { id: 1 };

  if (typeof body.auto_fetch_enabled === 'boolean') {
    updates.auto_fetch_enabled = body.auto_fetch_enabled;
  }
  if (typeof body.max_retries === 'number') {
    if (!Number.isInteger(body.max_retries) || body.max_retries < 0 || body.max_retries > 20) {
      res.status(400).json({ error: 'max_retries must be an integer between 0 and 20.' });
      return;
    }
    updates.max_retries = body.max_retries;
  }
  if (typeof body.poll_interval_seconds === 'number') {
    if (
      !Number.isInteger(body.poll_interval_seconds) ||
      body.poll_interval_seconds < 15 ||
      body.poll_interval_seconds > 3600
    ) {
      res.status(400).json({
        error: 'poll_interval_seconds must be an integer between 15 and 3600.',
      });
      return;
    }
    updates.poll_interval_seconds = body.poll_interval_seconds;
  }

  const { data, error } = await supabase
    .from('automation_settings')
    .upsert(updates, { onConflict: 'id' })
    .select('id, auto_fetch_enabled, max_retries, poll_interval_seconds, last_sync_at, updated_at')
    .single();

  if (error) {
    const mapped = mapSupabaseError(error, 'Failed to update automation settings in Supabase.');
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  await writeTaskLog(
    supabase,
    'info',
    'automation',
    `Auto-fetch ${data.auto_fetch_enabled ? 'enabled' : 'paused'} (max retries: ${data.max_retries}).`
  );
  res.json({ settings: data });
});

// POST /api/automation/sync
app.post('/api/automation/sync', async (_req: Request, res: Response) => {
  const supabase = getSupabaseAdmin();
  const apiKey = process.env.PRSOCIAL_API_KEY?.trim();

  if (!apiKey) {
    if (supabase) {
      await writeTaskLog(supabase, 'warn', 'sync', 'Sync skipped: PRSOCIAL_API_KEY is not configured.');
    }
    res.status(503).json({
      error: 'PRSOCIAL_API_KEY is not configured on the server. Step 2 (PR.SOCIAL integration) will wire live syncing.',
    });
    return;
  }

  if (supabase) {
    await writeTaskLog(
      supabase,
      'info',
      'sync',
      'Sync requested, awaiting Step 2 official PR.SOCIAL Worker API endpoint integration.'
    );
  }
  res.status(501).json({
    error: 'PR.SOCIAL Worker API sync is not implemented yet. Complete Supabase verification first, then proceed to Step 2.',
  });
});

// Catch-all for unknown /api/* routes so JSON is always returned
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found' });
});

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT || 3000);
  const host = '0.0.0.0';
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use(async (req: Request, res: Response, next) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = await fs.readFile(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  app.listen(port, host, () => {
    console.log(`Waqas Worker server running on http://${host}:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
