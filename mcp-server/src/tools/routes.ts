import { SahayakApiClient } from '../client.js';
import { createMockRoute, generateUuid } from '../storage.js';
import { HttpMethod, KeyValue, RouteResponse } from '../types.js';

export async function addRouteTool(
  client: SahayakApiClient,
  input: {
    environmentIdOrName: string;
    method: HttpMethod;
    endpoint: string;
    documentation?: string;
    statusCode?: number;
    body?: string;
    latency?: number;
    headers?: KeyValue[];
    payloadSchema?: string;
  }
): Promise<{ success: boolean; message: string; route?: any }> {
  const env = await client.getEnvironment(input.environmentIdOrName);
  if (!env) {
    return {
      success: false,
      message: `Environment '${input.environmentIdOrName}' not found.`,
    };
  }

  const cleanEndpoint = input.endpoint.replace(/^\/+/, '');
  const existingIdx = env.routes.findIndex(
    (r) => r.method.toLowerCase() === input.method.toLowerCase() && r.endpoint === cleanEndpoint
  );

  const route = createMockRoute({
    method: input.method as any,
    endpoint: cleanEndpoint,
    documentation: input.documentation,
    statusCode: input.statusCode,
    body: input.body,
    latency: input.latency,
    headers: input.headers,
    payloadSchema: input.payloadSchema,
  });

  if (existingIdx >= 0) {
    env.routes[existingIdx] = route;
  } else {
    env.routes.push(route);
  }

  env.updatedAt = new Date().toISOString();
  await client.saveEnvironment(env);

  return {
    success: true,
    message: `Route ${input.method.toUpperCase()} /${cleanEndpoint} ${existingIdx >= 0 ? 'updated' : 'added'} in environment '${env.name}'.`,
    route: {
      uuid: route.uuid,
      method: route.method,
      endpoint: `/${route.endpoint}`,
      statusCode: route.responses[0]?.statusCode,
    },
  };
}

export async function addResponseVariationTool(
  client: SahayakApiClient,
  input: {
    environmentIdOrName: string;
    routeEndpoint: string;
    method: HttpMethod;
    label: string;
    statusCode: number;
    body: string;
    ruleTarget?: 'query' | 'headers' | 'body';
    ruleProperty?: string;
    ruleValue?: string;
    latency?: number;
  }
): Promise<{ success: boolean; message: string }> {
  const env = await client.getEnvironment(input.environmentIdOrName);
  if (!env) {
    return { success: false, message: `Environment '${input.environmentIdOrName}' not found.` };
  }

  const cleanEndpoint = input.routeEndpoint.replace(/^\/+/, '');
  const route = env.routes.find(
    (r) => r.method.toLowerCase() === input.method.toLowerCase() && r.endpoint === cleanEndpoint
  );

  if (!route) {
    return {
      success: false,
      message: `Route ${input.method.toUpperCase()} /${cleanEndpoint} not found in environment '${env.name}'.`,
    };
  }

  const variation: RouteResponse = {
    uuid: generateUuid(),
    label: input.label,
    statusCode: input.statusCode,
    headers: [{ key: 'Content-Type', value: 'application/json' }],
    latency: input.latency ?? 0,
    bodyType: 'INLINE',
    body: input.body,
    filePath: '',
    databucketId: '',
    rules: input.ruleProperty
      ? [
          {
            uuid: generateUuid(),
            target: input.ruleTarget ?? 'query',
            property: input.ruleProperty,
            modifier: '',
            operator: 'equals',
            invert: false,
            value: input.ruleValue ?? 'true',
          },
        ]
      : [],
    rulesOperator: 'OR',
    defaultResponse: false,
  };

  route.responses.push(variation);
  env.updatedAt = new Date().toISOString();
  await client.saveEnvironment(env);

  return {
    success: true,
    message: `Added response variation '${input.label}' (HTTP ${input.statusCode}) to route ${input.method.toUpperCase()} /${cleanEndpoint}.`,
  };
}
