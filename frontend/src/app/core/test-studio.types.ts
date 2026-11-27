export type TestStepAction = 'navigate' | 'click' | 'type' | 'wait' | 'select' | 'clear';

export interface TestStep {
  id: string;
  action: TestStepAction;
  target?: string;
  value?: string;
  description?: string;
}

export interface ExpectedPayloadAssertion {
  endpointMatch: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  expectedBody?: Record<string, any> | string;
  matchMode?: 'contains' | 'exact';
}

export interface TestCase {
  id: string;
  name: string;
  description?: string;
  baseUrl?: string;
  steps: TestStep[];
  expectedUrl?: string;
  expectedText?: string;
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

export interface LiveExecutionStatus {
  isRunning: boolean;
  suiteName?: string;
  testCaseName?: string;
  stepIndex: number;
  totalSteps: number;
  action?: string;
  target?: string;
  description?: string;
  currentUrl?: string;
  screenshotBase64?: string;
  startedAt?: number;
}
