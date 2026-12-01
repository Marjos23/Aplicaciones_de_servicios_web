import { mkdir, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

const baseUrl = (process.env.LOAD_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const path = process.env.LOAD_PATH ?? '/health';
const requests = Number(process.env.LOAD_REQUESTS ?? 30);
const concurrency = Number(process.env.LOAD_CONCURRENCY ?? 5);
const token = process.env.LOAD_TOKEN;

if (!Number.isInteger(requests) || requests < 1) throw new Error('LOAD_REQUESTS debe ser entero > 0');
if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('LOAD_CONCURRENCY debe ser entero > 0');

const url = new URL(path, baseUrl).toString();
const headers = token ? { Authorization: `Bearer ${token}` } : {};
const durations = [];
let ok = 0;
let failed = 0;
let index = 0;

async function worker() {
  while (true) {
    const current = index++;
    if (current >= requests) return;
    const started = performance.now();
    try {
      const response = await fetch(url, { headers });
      durations.push(performance.now() - started);
      if (response.ok) ok += 1;
      else failed += 1;
      await response.arrayBuffer();
    } catch {
      durations.push(performance.now() - started);
      failed += 1;
    }
  }
}

const startedAt = performance.now();
await Promise.all(Array.from({ length: Math.min(concurrency, requests) }, worker));
const totalMs = performance.now() - startedAt;
durations.sort((a, b) => a - b);
const percentile = (p) => durations[Math.min(durations.length - 1, Math.ceil(p * durations.length) - 1)] ?? 0;
const avg = durations.reduce((sum, value) => sum + value, 0) / (durations.length || 1);

const report = {
  hypothesis: 'La ruta responde sin errores con una carga pequeña y controlada en entorno autorizado/local.',
  environment: { baseUrl, path, requests, concurrency, authenticated: Boolean(token) },
  results: {
    ok,
    failed,
    totalMs: Number(totalMs.toFixed(2)),
    avgMs: Number(avg.toFixed(2)),
    p95Ms: Number(percentile(0.95).toFixed(2)),
    maxMs: Number((durations[durations.length - 1] ?? 0).toFixed(2)),
  },
  timestamp: new Date().toISOString(),
};

await mkdir('reports', { recursive: true });
const file = `reports/basic-load-${Date.now()}.json`;
await writeFile(file, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, reportFile: file }, null, 2));
if (failed > 0) process.exitCode = 1;
