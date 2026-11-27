export type TestStepAction = 'navigate' | 'click' | 'type' | 'wait' | 'select' | 'clear';

export interface TestStep {
  id: string;
  action: TestStepAction;
  target?: string; // CSS selector (e.g. '#login-btn', 'button[type="submit"]') or URL path (e.g. '/login')
  value?: string; // text to type, or wait time in ms
  description?: string;
}

export interface ExpectedPayloadAssertion {
  endpointMatch: string; // URL substring, e.g. '/api/auth/login' or '/users'
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  expectedBody?: Record<string, any> | string; // Expected payload JSON object or string
  matchMode?: 'contains' | 'exact'; // 'contains' verifies expected fields are present with matching values
}

export interface TestCase {
  id: string;
  name: string;
  description?: string;
  baseUrl?: string; // e.g. 'http://localhost:4200' or 'https://my-app.vercel.app'
  steps: TestStep[];
  expectedUrl?: string; // Verify final URL contains this substring
  expectedText?: string; // Verify UI contains this text
  expectedPayload?: ExpectedPayloadAssertion;
}

export interface TestSuite {
  id: string;
  name: string;
  description?: string;
  baseUrl: string;
  testCases: TestCase[];
  createdAt?: string;
  updatedAt?: string;
}

export interface TestStepResult {
  stepId: string;
  action: string;
  target?: string;
  status: 'PASSED' | 'FAILED' | 'SKIPPED';
  message?: string;
  durationMs: number;
}

export interface PayloadVerificationResult {
  captured: boolean;
  endpoint?: string;
  method?: string;
  capturedPayload?: any;
  expectedPayload?: any;
  matched: boolean;
  mismatches: string[];
}

export interface TestCaseResult {
  testCaseId: string;
  testCaseName: string;
  status: 'PASSED' | 'FAILED';
  durationMs: number;
  steps: TestStepResult[];
  payloadVerification?: PayloadVerificationResult;
  uiVerification?: {
    urlMatched?: boolean;
    actualUrl?: string;
    textMatched?: boolean;
    expectedText?: string;
  };
  screenshotBase64?: string;
  error?: string;
}

export interface TestSuiteRunResult {
  suiteId?: string;
  suiteName?: string;
  baseUrl: string;
  totalTests: number;
  passedCount: number;
  failedCount: number;
  durationMs: number;
  results: TestCaseResult[];
}
