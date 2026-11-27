import { Environment } from './types.js';
import fs from 'node:fs';
import path from 'node:path';
import { saveMockoonFile } from './storage.js';

export interface ClientConfig {
  baseUrl: string;
  adminUser?: string;
  adminPass?: string;
  token?: string;
  dataDir?: string;
}

export class SahayakApiClient {
  private baseUrl: string;
  private adminUser: string;
  private adminPass: string;
  private token: string | null = null;
  private dataDir: string;

  constructor(config?: Partial<ClientConfig>) {
    this.baseUrl = (config?.baseUrl || process.env.SAHAYAK_API_URL || 'http://localhost:4000/api').replace(/\/+$/, '');
    this.adminUser = config?.adminUser || process.env.SAHAYAK_ADMIN_USER || 'frontend';
    this.adminPass = config?.adminPass || process.env.SAHAYAK_ADMIN_PASS || 'Best@?vDo';
    this.token = config?.token || process.env.SAHAYAK_API_TOKEN || null;
    this.dataDir = config?.dataDir || process.env.DATA_DIR || path.resolve(process.cwd(), '../backend/data');
  }

  private async getAuthToken(): Promise<string | null> {
    if (this.token) return this.token;
    try {
      const resp = await fetch(`${this.baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: this.adminUser, password: this.adminPass }),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { token?: string };
        this.token = data.token ?? null;
        return this.token;
      }
    } catch {
      // Backend not running or unreachable
    }
    return null;
  }

  private async fetchWithAuth(url: string, init?: RequestInit): Promise<Response> {
    const token = await this.getAuthToken();
    const headers = new Headers(init?.headers);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return fetch(url, { ...init, headers, signal: AbortSignal.timeout(12000) });
  }

  async isBackendLive(): Promise<boolean> {
    try {
      const resp = await fetch(`${this.baseUrl}/status`, { signal: AbortSignal.timeout(8000) });
      return resp.ok;
    } catch {
      return false;
    }
  }

  async listEnvironments(): Promise<Environment[]> {
    const isLive = await this.isBackendLive();
    if (isLive) {
      try {
        const resp = await this.fetchWithAuth(`${this.baseUrl}/environments`);
        if (resp.ok) {
          const list = (await resp.json()) as { uuid: string }[];
          const fullEnvs: Environment[] = [];
          for (const item of list) {
            const detailResp = await this.fetchWithAuth(`${this.baseUrl}/environments/${item.uuid}`);
            if (detailResp.ok) {
              fullEnvs.push((await detailResp.json()) as Environment);
            }
          }
          return fullEnvs;
        }
      } catch {
        // Fall back to local file scan
      }
    }

    // Local file storage scan fallback
    return this.scanLocalDataDir();
  }

  async getEnvironment(uuidOrName: string): Promise<Environment | null> {
    const envs = await this.listEnvironments();
    const match = envs.find((e) => e.uuid === uuidOrName || e.name.toLowerCase() === uuidOrName.toLowerCase());
    return match ?? null;
  }

  async saveEnvironment(env: Environment): Promise<{ ok: boolean; message: string; env: Environment }> {
    const isLive = await this.isBackendLive();
    if (isLive) {
      try {
        const existing = await this.fetchWithAuth(`${this.baseUrl}/environments/${env.uuid}`);
        if (existing.ok) {
          const existingData = (await existing.json()) as { version?: number };
          const version = existingData.version ?? env.version ?? 1;
          const updateResp = await this.fetchWithAuth(`${this.baseUrl}/environments/${env.uuid}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ version, environment: env }),
          });
          if (updateResp.ok) {
            return { ok: true, message: `Environment '${env.name}' updated on Sahayak server.`, env };
          }
        } else {
          const createResp = await this.fetchWithAuth(`${this.baseUrl}/environments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(env),
          });
          if (createResp.ok) {
            return { ok: true, message: `Environment '${env.name}' created on Sahayak server.`, env };
          }
        }
      } catch (err) {
        console.warn('[Sahayak MCP] API save failed, falling back to local file storage:', err);
      }
    }

    // Local File Mode Fallback
    this.saveLocalEnvironment(env);
    return {
      ok: true,
      message: `Environment '${env.name}' saved to local storage (server offline, file saved directly).`,
      env,
    };
  }

  private scanLocalDataDir(): Environment[] {
    const results: Environment[] = [];
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      const files = fs.readdirSync(this.dataDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const raw = fs.readFileSync(path.join(this.dataDir, file), 'utf-8');
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.uuid === 'string' && Array.isArray(parsed.routes)) {
              results.push(parsed as Environment);
            }
          } catch {
            // Ignore malformed files
          }
        }
      }
    } catch {
      // Ignore directory scan error
    }
    return results;
  }

  private saveLocalEnvironment(env: Environment): void {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }
      const targetFile = path.join(this.dataDir, `${env.uuid}.json`);
      fs.writeFileSync(targetFile, JSON.stringify(env, null, 2), 'utf-8');
    } catch (err) {
      console.error('[Sahayak MCP] Failed to write local environment file:', err);
    }
  }
}
