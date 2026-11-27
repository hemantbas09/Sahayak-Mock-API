import { SahayakApiClient } from '../client.js';
export declare function testMockEndpointTool(client: SahayakApiClient, input: {
    url: string;
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    headers?: Record<string, string>;
    body?: string;
}): Promise<{
    success: boolean;
    status: number;
    statusText: string;
    durationMs: number;
    responseHeaders: Record<string, string>;
    responseBody: any;
}>;
