import { SahayakApiClient } from '../client.js';
import { createDefaultEnvironment, createMockRoute, generateUuid, saveMockoonFile } from '../storage.js';
import { Environment, Route, RouteResponse, KeyValue } from '../types.js';

export interface EndpointInput {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  endpoint: string;
  documentation?: string;
  statusCode?: number;
  body?: string;
  latency?: number;
  headers?: KeyValue[];
  payloadSchema?: string;
  generateErrorResponses?: boolean;
  errorResponses?: Array<{
    statusCode: number;
    label?: string;
    body?: string;
    ruleTarget?: 'query' | 'headers' | 'body';
    ruleProperty?: string;
    ruleValue?: string;
  }>;
}

export interface ScaffoldFeatureInput {
  featureName: string;
  environmentName?: string;
  port?: number;
  endpointPrefix?: string;
  exportFilePath?: string;
  endpoints: EndpointInput[];
}

export async function scaffoldFeatureEndpoints(
  client: SahayakApiClient,
  input: ScaffoldFeatureInput
): Promise<{
  success: boolean;
  environment: {
    uuid: string;
    name: string;
    port: number;
    endpointPrefix: string;
    totalRoutes: number;
  };
  createdRoutes: Array<{
    method: string;
    endpoint: string;
    statusCode: number;
    responsesCount: number;
  }>;
  mockoonExportPath?: string;
  message: string;
  howToTest: {
    desktopApp: string;
    directUrl: string;
    curlExample: string;
  };
}> {
  const envName = input.environmentName || `${input.featureName} Mocks`;
  const existingEnvs = await client.listEnvironments();
  let env = existingEnvs.find((e) => e.name.toLowerCase() === envName.toLowerCase());

  if (!env) {
    env = createDefaultEnvironment({
      name: envName,
      port: input.port ?? 3001,
      endpointPrefix: input.endpointPrefix ?? '',
    });
  } else {
    if (input.port) env.port = input.port;
    if (input.endpointPrefix !== undefined) env.endpointPrefix = input.endpointPrefix;
  }

  const createdRoutesSummary: Array<{
    method: string;
    endpoint: string;
    statusCode: number;
    responsesCount: number;
  }> = [];

  for (const ep of input.endpoints) {
    const cleanEndpoint = ep.endpoint.replace(/^\/+/, '');
    
    // Check if route already exists
    const existingIndex = env.routes.findIndex(
      (r) => r.method.toLowerCase() === ep.method.toLowerCase() && r.endpoint === cleanEndpoint
    );

    const baseRoute = createMockRoute({
      method: ep.method,
      endpoint: cleanEndpoint,
      documentation: ep.documentation ?? `${ep.method.toUpperCase()} /${cleanEndpoint} for ${input.featureName}`,
      statusCode: ep.statusCode,
      body: ep.body,
      latency: ep.latency,
      headers: ep.headers,
      payloadSchema: ep.payloadSchema,
    });

    // Auto-generate standard error responses if requested
    if (ep.generateErrorResponses) {
      // 400 Bad Request variation triggered by query ?mock_error=400
      baseRoute.responses.push({
        uuid: generateUuid(),
        label: '400 - Bad Request (Trigger with ?mock_error=400)',
        statusCode: 400,
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        latency: ep.latency ?? 0,
        bodyType: 'INLINE',
        body: JSON.stringify(
          {
            success: false,
            error: {
              code: 'INVALID_REQUEST',
              message: `Validation failed for ${ep.method.toUpperCase()} /${cleanEndpoint}`,
              details: ['Required field missing or invalid format'],
            },
          },
          null,
          2
        ),
        filePath: '',
        databucketId: '',
        rules: [
          {
            uuid: generateUuid(),
            target: 'query',
            property: 'mock_error',
            modifier: '',
            operator: 'equals',
            invert: false,
            value: '400',
          },
        ],
        rulesOperator: 'OR',
        defaultResponse: false,
      });

      // 404 Not Found variation triggered by query ?mock_error=404
      baseRoute.responses.push({
        uuid: generateUuid(),
        label: '404 - Not Found (Trigger with ?mock_error=404)',
        statusCode: 404,
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        latency: ep.latency ?? 0,
        bodyType: 'INLINE',
        body: JSON.stringify(
          {
            success: false,
            error: {
              code: 'RESOURCE_NOT_FOUND',
              message: `The requested resource at /${cleanEndpoint} was not found`,
            },
          },
          null,
          2
        ),
        filePath: '',
        databucketId: '',
        rules: [
          {
            uuid: generateUuid(),
            target: 'query',
            property: 'mock_error',
            modifier: '',
            operator: 'equals',
            invert: false,
            value: '404',
          },
        ],
        rulesOperator: 'OR',
        defaultResponse: false,
      });

      // 500 Internal Error variation triggered by query ?mock_error=500
      baseRoute.responses.push({
        uuid: generateUuid(),
        label: '500 - Server Error (Trigger with ?mock_error=500)',
        statusCode: 500,
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        latency: ep.latency ?? 0,
        bodyType: 'INLINE',
        body: JSON.stringify(
          {
            success: false,
            error: {
              code: 'INTERNAL_SERVER_ERROR',
              message: 'An unexpected server error occurred. Please try again later.',
            },
          },
          null,
          2
        ),
        filePath: '',
        databucketId: '',
        rules: [
          {
            uuid: generateUuid(),
            target: 'query',
            property: 'mock_error',
            modifier: '',
            operator: 'equals',
            invert: false,
            value: '500',
          },
        ],
        rulesOperator: 'OR',
        defaultResponse: false,
      });
    }

    // Add any custom error responses provided by user
    if (ep.errorResponses && ep.errorResponses.length > 0) {
      for (const errResp of ep.errorResponses) {
        baseRoute.responses.push({
          uuid: generateUuid(),
          label: errResp.label ?? `${errResp.statusCode} - Error Response`,
          statusCode: errResp.statusCode,
          headers: [{ key: 'Content-Type', value: 'application/json' }],
          latency: ep.latency ?? 0,
          bodyType: 'INLINE',
          body: errResp.body ?? JSON.stringify({ error: errResp.label ?? 'Error' }, null, 2),
          filePath: '',
          databucketId: '',
          rules: errResp.ruleProperty
            ? [
                {
                  uuid: generateUuid(),
                  target: errResp.ruleTarget ?? 'query',
                  property: errResp.ruleProperty,
                  modifier: '',
                  operator: 'equals',
                  invert: false,
                  value: errResp.ruleValue ?? 'true',
                },
              ]
            : [],
          rulesOperator: 'OR',
          defaultResponse: false,
        });
      }
    }

    if (existingIndex >= 0) {
      env.routes[existingIndex] = baseRoute;
    } else {
      env.routes.push(baseRoute);
    }

    createdRoutesSummary.push({
      method: ep.method.toUpperCase(),
      endpoint: `/${cleanEndpoint}`,
      statusCode: ep.statusCode ?? (ep.method === 'post' ? 201 : 200),
      responsesCount: baseRoute.responses.length,
    });
  }

  // Save to Sahayak (API or local file storage)
  env.updatedAt = new Date().toISOString();
  await client.saveEnvironment(env);

  // Export Mockoon JSON file if requested or by default
  const exportPath = input.exportFilePath || `./mockoon-${input.featureName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
  saveMockoonFile(exportPath, env);

  const firstRoute = createdRoutesSummary[0];
  const prefixStr = env.endpointPrefix ? `/${env.endpointPrefix}` : '';
  const sampleUrl = `http://localhost:${env.port}${prefixStr}${firstRoute ? firstRoute.endpoint : ''}`;

  return {
    success: true,
    environment: {
      uuid: env.uuid,
      name: env.name,
      port: env.port,
      endpointPrefix: env.endpointPrefix,
      totalRoutes: env.routes.length,
    },
    createdRoutes: createdRoutesSummary,
    mockoonExportPath: exportPath,
    message: `Successfully scaffolded ${createdRoutesSummary.length} endpoints for '${input.featureName}' in environment '${env.name}'.`,
    howToTest: {
      desktopApp: `Open Mockoon Desktop -> Open Environment -> Select file '${exportPath}' -> Click Play (Run).`,
      directUrl: sampleUrl,
      curlExample: `curl -X ${firstRoute ? firstRoute.method : 'GET'} "${sampleUrl}" -H "Content-Type: application/json"`,
    },
  };
}
