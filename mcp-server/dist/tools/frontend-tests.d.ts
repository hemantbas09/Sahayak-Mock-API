import { SahayakApiClient } from '../client.js';
export interface FrontendTestCaseInput {
    name: string;
    description?: string;
    baseUrl?: string;
    steps: Array<{
        action: 'navigate' | 'click' | 'type' | 'wait' | 'select' | 'clear';
        target?: string;
        value?: string;
        description?: string;
    }>;
    expectedUrl?: string;
    expectedText?: string;
    expectedPayload?: {
        endpointMatch: string;
        method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
        expectedBody?: Record<string, any> | string;
        matchMode?: 'contains' | 'exact';
    };
}
export declare function runFrontendTestsTool(client: SahayakApiClient, input: {
    baseUrl: string;
    suiteName?: string;
    suiteId?: string;
    testCases?: FrontendTestCaseInput[];
    headless?: boolean;
    slowMo?: number;
}): Promise<{
    success: boolean;
    suiteName: string;
    totalTests: number;
    passedCount: number;
    failedCount: number;
    durationMs: number;
    results: Array<{
        testName: string;
        status: 'PASSED' | 'FAILED';
        durationMs: number;
        error?: string;
        payloadVerification?: {
            captured: boolean;
            endpoint?: string;
            matched: boolean;
            capturedPayload?: any;
            expectedPayload?: any;
            mismatches: string[];
        };
        uiVerification?: {
            urlMatched?: boolean;
            actualUrl?: string;
            textMatched?: boolean;
            expectedText?: string;
        };
    }>;
}>;
export declare function listTestSuitesTool(client: SahayakApiClient): Promise<any>;
export declare function saveTestSuiteTool(client: SahayakApiClient, input: {
    id?: string;
    name: string;
    description?: string;
    baseUrl: string;
    testCases: FrontendTestCaseInput[];
}): Promise<any>;
