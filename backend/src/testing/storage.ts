import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { TestSuite } from './types.js';

export function getTestSuitesDir(baseDataDir?: string): string {
  const dir = baseDataDir || path.resolve(process.cwd(), 'data');
  const suitesDir = path.join(dir, 'test-suites');
  if (!fs.existsSync(suitesDir)) {
    fs.mkdirSync(suitesDir, { recursive: true });
  }
  return suitesDir;
}

export function getDefaultSampleSuite(): TestSuite {
  return {
    id: 'sample-suite-1',
    name: 'Sahayak Authentication Test Suite (Positive & Negative)',
    description: 'Comprehensive login test suite covering successful admin login, invalid password error, non-existent user rejection, and empty validation checks with payload assertions and visual mouse tracking.',
    baseUrl: 'http://localhost:4000',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    testCases: [
      {
        id: 'tc-login-pos',
        name: 'Positive Case: Successful Admin Login with Valid Credentials',
        description: "Glides cursor to username, types 'frontend', glides to password, types 'Best@?vDo', clicks Sign In button, verifies outgoing POST /api/auth/login payload, and verifies redirect to /environments.",
        baseUrl: 'http://localhost:4000',
        steps: [
          { id: 's1', action: 'navigate', target: '/login', description: 'Navigate to login screen' },
          { id: 's2', action: 'type', target: 'input[name="username"]', value: 'frontend', description: "Type admin username 'frontend'" },
          { id: 's3', action: 'type', target: 'input[name="password"]', value: 'Best@?vDo', description: 'Type admin password' },
          { id: 's4', action: 'click', target: 'button[type="submit"]', description: 'Click Sign in button' },
          { id: 's5', action: 'wait', value: '1500', description: 'Wait for authentication & redirect' },
        ],
        expectedPayload: {
          endpointMatch: '/api/auth/login',
          method: 'POST',
          expectedBody: {
            username: 'frontend',
          },
          matchMode: 'contains',
        },
        expectedUrl: '/environments',
      },
      {
        id: 'tc-login-neg-pwd',
        name: 'Negative Case: Login with Invalid Password',
        description: "Enters valid username 'frontend' but incorrect password 'WrongPass123!'. Clicks Sign In, verifies error alert 'Invalid credentials' appears, and confirms page stays on /login.",
        baseUrl: 'http://localhost:4000',
        steps: [
          { id: 's1', action: 'navigate', target: '/login', description: 'Navigate to login screen' },
          { id: 's2', action: 'type', target: 'input[name="username"]', value: 'frontend', description: "Type username 'frontend'" },
          { id: 's3', action: 'type', target: 'input[name="password"]', value: 'WrongPass123!', description: 'Type wrong password' },
          { id: 's4', action: 'click', target: 'button[type="submit"]', description: 'Click Sign in button' },
          { id: 's5', action: 'wait', value: '1000', description: 'Wait for error alert to appear' },
        ],
        expectedPayload: {
          endpointMatch: '/api/auth/login',
          method: 'POST',
          expectedBody: {
            username: 'frontend',
          },
          matchMode: 'contains',
        },
        expectedUrl: '/login',
        expectedText: 'Invalid credentials',
      },
      {
        id: 'tc-login-neg-user',
        name: 'Negative Case: Login with Non-Existent User',
        description: "Attempts to sign in with an unregistered username 'fake_user_404'. Confirms rejection with 'Invalid credentials' error and stays on /login.",
        baseUrl: 'http://localhost:4000',
        steps: [
          { id: 's1', action: 'navigate', target: '/login', description: 'Navigate to login screen' },
          { id: 's2', action: 'type', target: 'input[name="username"]', value: 'fake_user_404', description: 'Type unknown username' },
          { id: 's3', action: 'type', target: 'input[name="password"]', value: 'somePassword123', description: 'Type password' },
          { id: 's4', action: 'click', target: 'button[type="submit"]', description: 'Click Sign in button' },
          { id: 's5', action: 'wait', value: '1000', description: 'Wait for error message' },
        ],
        expectedUrl: '/login',
        expectedText: 'Invalid credentials',
      },
      {
        id: 'tc-login-neg-empty',
        name: 'Negative Case: Empty Form Submission Validation',
        description: 'Clicks Sign In immediately without entering credentials. Confirms required input validation prevents submission and remains on /login.',
        baseUrl: 'http://localhost:4000',
        steps: [
          { id: 's1', action: 'navigate', target: '/login', description: 'Navigate to login screen' },
          { id: 's2', action: 'click', target: 'button[type="submit"]', description: 'Click Sign In with empty fields' },
          { id: 's3', action: 'wait', value: '800', description: 'Wait to verify no redirection occurs' },
        ],
        expectedUrl: '/login',
      },
    ],
  };
}

export function listTestSuites(baseDataDir?: string): TestSuite[] {
  const dir = getTestSuitesDir(baseDataDir);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));

  const suites: TestSuite[] = [];
  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(dir, file), 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && parsed.id && Array.isArray(parsed.testCases)) {
        suites.push(parsed);
      }
    } catch {
      // Ignore invalid files
    }
  }

  // If none exist, seed default sample suite
  if (suites.length === 0) {
    const sample = getDefaultSampleSuite();
    saveTestSuite(sample, baseDataDir);
    suites.push(sample);
  }

  return suites;
}

export function getTestSuite(id: string, baseDataDir?: string): TestSuite | null {
  const suites = listTestSuites(baseDataDir);
  return suites.find((s) => s.id === id) || null;
}

export function saveTestSuite(suite: TestSuite, baseDataDir?: string): TestSuite {
  const dir = getTestSuitesDir(baseDataDir);
  if (!suite.id) {
    suite.id = crypto.randomUUID();
  }
  suite.updatedAt = new Date().toISOString();
  if (!suite.createdAt) {
    suite.createdAt = new Date().toISOString();
  }
  const filePath = path.join(dir, `${suite.id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(suite, null, 2), 'utf-8');
  return suite;
}

export function deleteTestSuite(id: string, baseDataDir?: string): boolean {
  const dir = getTestSuitesDir(baseDataDir);
  const filePath = path.join(dir, `${id}.json`);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    return true;
  }
  return false;
}
