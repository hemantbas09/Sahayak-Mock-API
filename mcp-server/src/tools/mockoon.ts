import fs from 'node:fs';
import path from 'node:path';
import { SahayakApiClient } from '../client.js';
import { saveMockoonFile, generateUuid } from '../storage.js';
import { Environment } from '../types.js';

export async function exportMockoonTool(
  client: SahayakApiClient,
  input: {
    environmentIdOrName: string;
    outputPath: string;
  }
): Promise<{ success: boolean; filePath: string; message: string }> {
  const env = await client.getEnvironment(input.environmentIdOrName);
  if (!env) {
    return {
      success: false,
      filePath: input.outputPath,
      message: `Environment '${input.environmentIdOrName}' not found.`,
    };
  }

  const resolvedPath = path.resolve(input.outputPath);
  saveMockoonFile(resolvedPath, env);

  return {
    success: true,
    filePath: resolvedPath,
    message: `Environment '${env.name}' successfully exported to Mockoon JSON file at '${resolvedPath}'. It can be opened directly in Mockoon Desktop.`,
  };
}

export async function importMockoonTool(
  client: SahayakApiClient,
  input: {
    filePath: string;
    overrideName?: string;
  }
): Promise<{ success: boolean; environment?: any; message: string }> {
  const resolvedPath = path.resolve(input.filePath);
  if (!fs.existsSync(resolvedPath)) {
    return {
      success: false,
      message: `File not found at path: ${resolvedPath}`,
    };
  }

  try {
    const raw = fs.readFileSync(resolvedPath, 'utf-8');
    const parsed = JSON.parse(raw);

    if (!parsed || !Array.isArray(parsed.routes)) {
      return {
        success: false,
        message: 'Invalid Mockoon file format: missing routes array.',
      };
    }

    const env: Environment = {
      uuid: parsed.uuid || generateUuid(),
      name: input.overrideName || parsed.name || 'Imported Mockoon Environment',
      port: parsed.port || 3001,
      endpointPrefix: parsed.endpointPrefix || '',
      headers: parsed.headers || [],
      proxyMode: parsed.proxyMode || false,
      proxyHost: parsed.proxyHost || '',
      proxyRemovePrefix: parsed.proxyRemovePrefix || false,
      tlsOptions: parsed.tlsOptions || { enabled: false, certPath: '', keyPath: '', passphrase: '' },
      routes: parsed.routes || [],
      data: parsed.data || [],
      version: parsed.version || 1,
      createdAt: parsed.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await client.saveEnvironment(env);

    return {
      success: true,
      environment: {
        uuid: env.uuid,
        name: env.name,
        port: env.port,
        routesCount: env.routes.length,
      },
      message: `Successfully imported Mockoon environment '${env.name}' with ${env.routes.length} routes into Sahayak.`,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Failed to parse or import Mockoon file: ${err.message}`,
    };
  }
}
