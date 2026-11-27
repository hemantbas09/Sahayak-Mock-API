import { SahayakApiClient } from '../client.js';
import { KeyValue } from '../types.js';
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
export declare function scaffoldFeatureEndpoints(client: SahayakApiClient, input: ScaffoldFeatureInput): Promise<{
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
}>;
