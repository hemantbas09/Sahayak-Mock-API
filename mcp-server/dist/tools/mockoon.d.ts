import { SahayakApiClient } from '../client.js';
export declare function exportMockoonTool(client: SahayakApiClient, input: {
    environmentIdOrName: string;
    outputPath: string;
}): Promise<{
    success: boolean;
    filePath: string;
    message: string;
}>;
export declare function importMockoonTool(client: SahayakApiClient, input: {
    filePath: string;
    overrideName?: string;
}): Promise<{
    success: boolean;
    environment?: any;
    message: string;
}>;
