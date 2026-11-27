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

export async function runFrontendTestsTool(
  client: SahayakApiClient,
  input: {
    baseUrl: string;
    suiteName?: string;
    suiteId?: string;
    testCases?: FrontendTestCaseInput[];
    headless?: boolean;
    slowMo?: number;
  }
): Promise<{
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
}> {
  const isLive = await client.isBackendLive();

  // If backend is running, call /api/test-studio/run
  if (isLive) {
    try {
      const resp = await fetch(`${(client as any).baseUrl}/test-studio/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseUrl: input.baseUrl,
          suiteName: input.suiteName || 'Automated Frontend Tests',
          suiteId: input.suiteId,
          headless: input.headless,
          slowMo: input.slowMo,
          testCases: input.testCases?.map((tc, idx) => ({
            id: `tc-${idx + 1}`,
            name: tc.name,
            description: tc.description,
            baseUrl: tc.baseUrl || input.baseUrl,
            steps: tc.steps.map((s, sIdx) => ({
              id: `s-${sIdx + 1}`,
              action: s.action,
              target: s.target,
              value: s.value,
              description: s.description,
            })),
            expectedUrl: tc.expectedUrl,
            expectedText: tc.expectedText,
            expectedPayload: tc.expectedPayload,
          })),
        }),
        signal: AbortSignal.timeout(60000), // 60s timeout for browser execution
      });

      if (resp.ok) {
        const json = (await resp.json()) as any;
        const data = json.data;
        return {
          success: true,
          suiteName: data.suiteName,
          totalTests: data.totalTests,
          passedCount: data.passedCount,
          failedCount: data.failedCount,
          durationMs: data.durationMs,
          results: data.results.map((r: any) => ({
            testName: r.testCaseName,
            status: r.status,
            durationMs: r.durationMs,
            error: r.error,
            payloadVerification: r.payloadVerification,
            uiVerification: r.uiVerification,
          })),
        };
      }
    } catch (err: any) {
      console.warn('[MCP] Backend runner call failed:', err.message);
    }
  }

  // If backend is offline, inform user to start backend
  return {
    success: false,
    suiteName: input.suiteName || 'Frontend Test Suite',
    totalTests: input.testCases?.length || 0,
    passedCount: 0,
    failedCount: input.testCases?.length || 0,
    durationMs: 0,
    results: [
      {
        testName: 'Runner Connection',
        status: 'FAILED',
        durationMs: 0,
        error:
          'Sahayak backend is not running. Please start the backend (npm run start:backend) or configure SAHAYAK_API_URL to execute automated browser tests.',
      },
    ],
  };
}

export async function listTestSuitesTool(client: SahayakApiClient) {
  const isLive = await client.isBackendLive();
  if (isLive) {
    try {
      const resp = await fetch(`${(client as any).baseUrl}/test-studio/suites`);
      if (resp.ok) {
        return await resp.json();
      }
    } catch (err: any) {
      console.warn('[MCP] listTestSuites failed:', err.message);
    }
  }
  return { success: false, error: 'Sahayak backend is not running.' };
}

export async function saveTestSuiteTool(
  client: SahayakApiClient,
  input: {
    id?: string;
    name: string;
    description?: string;
    baseUrl: string;
    testCases: FrontendTestCaseInput[];
  }
) {
  const isLive = await client.isBackendLive();
  if (isLive) {
    try {
      const suiteId = input.id || input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const resp = await fetch(`${(client as any).baseUrl}/test-studio/suites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: suiteId,
          name: input.name,
          description: input.description,
          baseUrl: input.baseUrl,
          testCases: input.testCases.map((tc, idx) => ({
            id: `tc-${idx + 1}`,
            name: tc.name,
            description: tc.description,
            baseUrl: tc.baseUrl || input.baseUrl,
            steps: tc.steps.map((s, sIdx) => ({
              id: `s-${sIdx + 1}`,
              action: s.action,
              target: s.target,
              value: s.value,
              description: s.description,
            })),
            expectedUrl: tc.expectedUrl,
            expectedText: tc.expectedText,
            expectedPayload: tc.expectedPayload,
          })),
        }),
      });
      if (resp.ok) {
        return await resp.json();
      }
    } catch (err: any) {
      console.warn('[MCP] saveTestSuite failed:', err.message);
    }
  }
  return { success: false, error: 'Sahayak backend is not running.' };
}
