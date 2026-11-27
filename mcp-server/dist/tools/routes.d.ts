import { SahayakApiClient } from '../client.js';
import { HttpMethod, KeyValue } from '../types.js';
export declare function addRouteTool(client: SahayakApiClient, input: {
    environmentIdOrName: string;
    method: HttpMethod;
    endpoint: string;
    documentation?: string;
    statusCode?: number;
    body?: string;
    latency?: number;
    headers?: KeyValue[];
    payloadSchema?: string;
}): Promise<{
    success: boolean;
    message: string;
    route?: any;
}>;
export declare function addResponseVariationTool(client: SahayakApiClient, input: {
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
}): Promise<{
    success: boolean;
    message: string;
}>;
