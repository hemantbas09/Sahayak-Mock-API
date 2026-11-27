import { Environment, MockoonExportEnvironment, Route, KeyValue } from './types.js';
export declare function generateUuid(): string;
/**
 * Creates a clean Mockoon-compatible environment structure.
 */
export declare function createDefaultEnvironment(options: {
    name: string;
    port?: number;
    endpointPrefix?: string;
}): Environment;
/**
 * Creates a standard mock route with default 200 response and optional additional responses.
 */
export declare function createMockRoute(options: {
    method: 'get' | 'post' | 'put' | 'patch' | 'delete';
    endpoint: string;
    documentation?: string;
    statusCode?: number;
    body?: string;
    latency?: number;
    headers?: KeyValue[];
    payloadSchema?: string;
}): Route;
/**
 * Strips internal metadata to generate 100% Mockoon Desktop compatible JSON.
 */
export declare function toMockoonFormat(env: Environment): MockoonExportEnvironment;
/**
 * Saves environment to a Mockoon-compatible JSON file.
 */
export declare function saveMockoonFile(filePath: string, env: Environment): void;
/**
 * Reads local environment file from backend/data or specified path.
 */
export declare function readLocalEnvironmentFile(filePath: string): Environment | null;
