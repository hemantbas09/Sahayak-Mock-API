import { SahayakApiClient } from '../client.js';
import { createDefaultEnvironment } from '../storage.js';
import { Environment, KeyValue } from '../types.js';

export async function listEnvironmentsTool(client: SahayakApiClient): Promise<{
  count: number;
  environments: Array<{
    uuid: string;
    name: string;
    port: number;
    endpointPrefix: string;
    routeCount: number;
    proxyMode: boolean;
  }>;
}> {
  const envs = await client.listEnvironments();
  return {
    count: envs.length,
    environments: envs.map((e) => ({
      uuid: e.uuid,
      name: e.name,
      port: e.port,
      endpointPrefix: e.endpointPrefix,
      routeCount: e.routes.length,
      proxyMode: e.proxyMode,
    })),
  };
}

export async function getEnvironmentTool(
  client: SahayakApiClient,
  identifier: string
): Promise<{ found: boolean; environment?: Environment; message?: string }> {
  const env = await client.getEnvironment(identifier);
  if (!env) {
    return {
      found: false,
      message: `Environment '${identifier}' not found in Sahayak server or local data directory.`,
    };
  }
  return {
    found: true,
    environment: env,
  };
}

export async function createEnvironmentTool(
  client: SahayakApiClient,
  input: {
    name: string;
    port?: number;
    endpointPrefix?: string;
    headers?: KeyValue[];
  }
): Promise<{ success: boolean; message: string; environment: Environment }> {
  const env = createDefaultEnvironment({
    name: input.name,
    port: input.port,
    endpointPrefix: input.endpointPrefix,
  });

  if (input.headers && input.headers.length > 0) {
    env.headers = [...env.headers, ...input.headers];
  }

  const result = await client.saveEnvironment(env);
  return {
    success: result.ok,
    message: result.message,
    environment: result.env,
  };
}
