import { Environment } from './types.js';
export interface ClientConfig {
    baseUrl: string;
    adminUser?: string;
    adminPass?: string;
    token?: string;
    dataDir?: string;
}
export declare class SahayakApiClient {
    private baseUrl;
    private adminUser;
    private adminPass;
    private token;
    private dataDir;
    constructor(config?: Partial<ClientConfig>);
    private getAuthToken;
    private fetchWithAuth;
    isBackendLive(): Promise<boolean>;
    listEnvironments(): Promise<Environment[]>;
    getEnvironment(uuidOrName: string): Promise<Environment | null>;
    saveEnvironment(env: Environment): Promise<{
        ok: boolean;
        message: string;
        env: Environment;
    }>;
    private scanLocalDataDir;
    private saveLocalEnvironment;
}
