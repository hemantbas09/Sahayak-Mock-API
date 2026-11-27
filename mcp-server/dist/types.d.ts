/**
 * Sahayak & Mockoon domain types for MCP server.
 */
export interface KeyValue {
    key: string;
    value: string;
}
export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options';
export type RouteType = 'http' | 'crud';
export type ResponseMode = null | 'RANDOM' | 'SEQUENTIAL';
export type BodyType = 'INLINE' | 'FILE' | 'DATABUCKET' | 'NONE';
export type RulesOperator = 'AND' | 'OR';
export type RuleTarget = 'body' | 'query' | 'params' | 'headers' | 'cookie' | 'global_var' | 'request_number' | 'data_bucket';
export interface RouteRule {
    uuid: string;
    target: RuleTarget;
    property: string;
    modifier: string;
    operator: string;
    invert: boolean;
    value: string;
}
export interface PayloadValidation {
    enabled: boolean;
    schema: string;
    errorStatus: number;
    errorBody: string;
}
export interface RouteResponse {
    uuid: string;
    label: string;
    statusCode: number;
    headers: KeyValue[];
    latency: number;
    bodyType: BodyType;
    body: string;
    filePath: string;
    databucketId: string;
    rules: RouteRule[];
    rulesOperator: RulesOperator;
    defaultResponse: boolean;
    payloadValidation?: PayloadValidation;
}
export interface Route {
    uuid: string;
    type: RouteType;
    method: HttpMethod;
    endpoint: string;
    documentation: string;
    responseMode: ResponseMode;
    responses: RouteResponse[];
    proxyHost: string;
    proxyRemovePrefix: boolean;
}
export interface DataBucket {
    uuid: string;
    name: string;
    content: string;
}
export interface TlsOptions {
    enabled: boolean;
    certPath: string;
    keyPath: string;
    passphrase: string;
}
export interface Environment {
    uuid: string;
    name: string;
    port: number;
    endpointPrefix: string;
    headers: KeyValue[];
    proxyMode: boolean;
    proxyHost: string;
    proxyRemovePrefix: boolean;
    tlsOptions: TlsOptions;
    routes: Route[];
    data: DataBucket[];
    version: number;
    createdAt?: string;
    updatedAt?: string;
}
export interface MockoonExportEnvironment extends Omit<Environment, 'version' | 'createdAt' | 'updatedAt'> {
    lastMigration?: number;
}
