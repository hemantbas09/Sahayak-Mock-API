import { SahayakApiClient } from '../client.js';
import { Environment, KeyValue } from '../types.js';
export declare function listEnvironmentsTool(client: SahayakApiClient): Promise<{
    count: number;
    environments: Array<{
        uuid: string;
        name: string;
        port: number;
        endpointPrefix: string;
        routeCount: number;
        proxyMode: boolean;
    }>;
}>;
export declare function getEnvironmentTool(client: SahayakApiClient, identifier: string): Promise<{
    found: boolean;
    environment?: Environment;
    message?: string;
}>;
export declare function createEnvironmentTool(client: SahayakApiClient, input: {
    name: string;
    port?: number;
    endpointPrefix?: string;
    headers?: KeyValue[];
}): Promise<{
    success: boolean;
    message: string;
    environment: Environment;
}>;
