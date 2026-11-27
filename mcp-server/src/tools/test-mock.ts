import { SahayakApiClient } from '../client.js';

export async function testMockEndpointTool(
  client: SahayakApiClient,
  input: {
    url: string;
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    headers?: Record<string, string>;
    body?: string;
  }
): Promise<{
  success: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  responseHeaders: Record<string, string>;
  responseBody: any;
}> {
  const method = input.method || 'GET';
  const startTime = Date.now();

  try {
    const fetchHeaders: HeadersInit = {
      'Content-Type': 'application/json',
      ...(input.headers || {}),
    };

    const reqInit: RequestInit = {
      method,
      headers: fetchHeaders,
      signal: AbortSignal.timeout(6000),
    };

    if (input.body && ['POST', 'PUT', 'PATCH'].includes(method)) {
      reqInit.body = input.body;
    }

    const response = await fetch(input.url, reqInit);
    const durationMs = Date.now() - startTime;

    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    let responseBody: any;
    const text = await response.text();
    try {
      responseBody = JSON.parse(text);
    } catch {
      responseBody = text;
    }

    return {
      success: response.ok,
      status: response.status,
      statusText: response.statusText,
      durationMs,
      responseHeaders,
      responseBody,
    };
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    return {
      success: false,
      status: 0,
      statusText: `Request failed: ${err.message}`,
      durationMs,
      responseHeaders: {},
      responseBody: {
        error: err.message,
        hint: 'Ensure either the Sahayak server is running or Mockoon Desktop is serving the environment on this port.',
      },
    };
  }
}
