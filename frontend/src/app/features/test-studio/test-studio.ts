import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TestStudioService } from '../../core/test-studio.service';
import { TestCase, TestStep, TestSuite, TestSuiteRunResult, TestCaseResult, LiveExecutionStatus } from '../../core/test-studio.types';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { Spinner } from '../../shared/components/spinner/spinner';

@Component({
  selector: 'app-test-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent, Spinner],
  templateUrl: './test-studio.html',
  styleUrls: ['./test-studio.scss'],
})
export class TestStudio implements OnInit {
  private readonly testService = inject(TestStudioService);
  private readonly router = inject(Router);

  // State signals
  readonly currentSuite = signal<TestSuite>({
    id: 'suite-1',
    name: 'Frontend Test Suite',
    description: 'Automated functional and payload verification tests',
    baseUrl: 'http://localhost:4000',
    testCases: [],
  });

  readonly isRunning = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly liveBrowserMode = signal<boolean>(true);
  readonly activeSideTab = signal<'results' | 'preview'>('results');
  readonly runResult = signal<TestSuiteRunResult | null>(null);
  readonly selectedScreenshot = signal<string | null>(null);
  readonly payloadEditorJson = signal<Record<string, string>>({}); // testCaseId -> stringified json
  readonly liveStatus = signal<LiveExecutionStatus | null>(null);
  private pollInterval: any = null;

  private readonly sanitizer = inject(DomSanitizer);

  get sanitizedBaseUrl(): SafeResourceUrl {
    return this.sanitizer.bypassSecurityTrustResourceUrl(this.currentSuite().baseUrl || 'about:blank');
  }

  openTargetOnSide(): void {
    const url = this.currentSuite().baseUrl || 'http://localhost:4000';
    window.open(url, 'SahayakTargetApp', 'width=1150,height=960,left=720,top=30');
  }

  getProgressPercent(): number {
    const status = this.liveStatus();
    if (!status || !status.totalSteps) return 15;
    return Math.min(100, Math.max(5, Math.round((status.stepIndex / status.totalSteps) * 100)));
  }

  async ngOnInit(): Promise<void> {
    try {
      const sample = await this.testService.getSampleSuite();
      if (sample) {
        this.currentSuite.set(sample);
        this.syncPayloadJsonStrings(sample.testCases);
      }
    } catch {
      this.loadFallbackSample();
    }
  }

  private loadFallbackSample(): void {
    const fallback: TestSuite = {
      id: 'sample-suite-1',
      name: 'Sahayak Authentication Test Suite (Positive & Negative)',
      description: 'Comprehensive login test suite covering successful admin login, invalid password error, non-existent user rejection, and empty validation checks with payload assertions and visual mouse tracking.',
      baseUrl: 'http://localhost:4000',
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
    this.currentSuite.set(fallback);
    this.syncPayloadJsonStrings(fallback.testCases);
  }

  private syncPayloadJsonStrings(testCases: TestCase[]): void {
    const map: Record<string, string> = {};
    for (const tc of testCases) {
      if (tc.expectedPayload?.expectedBody) {
        map[tc.id] =
          typeof tc.expectedPayload.expectedBody === 'string'
            ? tc.expectedPayload.expectedBody
            : JSON.stringify(tc.expectedPayload.expectedBody, null, 2);
      } else {
        map[tc.id] = '{\n  "email": "user@example.com"\n}';
      }
    }
    this.payloadEditorJson.set(map);
  }

  setBaseUrlPreset(url: string): void {
    const clean = url.trim().replace(/\/+$/, '');
    this.currentSuite.update((s) => ({
      ...s,
      baseUrl: clean,
      testCases: s.testCases.map((tc) => ({
        ...tc,
        baseUrl: clean,
        steps: tc.steps.map((step) => ({
          ...step,
          target: step.action === 'navigate' && step.target ? step.target.replace(/^https?:\/\/[^\/]+/, '') : step.target,
        })),
      })),
    }));
  }

  async runAllTests(): Promise<void> {
    if (this.isRunning()) return;
    this.isRunning.set(true);
    this.runResult.set(null);
    this.liveStatus.set(null);

    const suite = this.currentSuite();
    const activeBase = (suite.baseUrl || 'http://localhost:4000').trim().replace(/\/+$/, '');

    // Normalize all test cases to the activeBase URL and strip hardcoded external hosts
    for (const tc of suite.testCases) {
      tc.baseUrl = activeBase;
      for (const step of tc.steps) {
        if (step.action === 'navigate' && step.target) {
          step.target = step.target.replace(/^https?:\/\/[^\/]+/, '');
          if (!step.target.startsWith('/')) step.target = '/' + step.target;
        }
      }
    }

    // Sync any edited JSON payloads before executing
    const payloadMap = this.payloadEditorJson();
    for (const tc of suite.testCases) {
      if (tc.expectedPayload && payloadMap[tc.id]) {
        try {
          tc.expectedPayload.expectedBody = JSON.parse(payloadMap[tc.id]);
        } catch {
          tc.expectedPayload.expectedBody = payloadMap[tc.id];
        }
      }
    }

    // Start live status polling for the sandbox view
    this.pollInterval = setInterval(async () => {
      try {
        const status = await this.testService.getLiveStatus();
        this.liveStatus.set(status);
      } catch {}
    }, 300);

    try {
      const res = await this.testService.runTests({
        testCases: suite.testCases,
        baseUrl: activeBase,
        suiteName: suite.name,
        suiteId: suite.id,
        headless: !this.liveBrowserMode(),
        slowMo: this.liveBrowserMode() ? 120 : 0,
      });
      this.runResult.set(res);
    } catch (err: any) {
      alert(`Test run failed: ${err.message || 'Server error'}`);
    } finally {
      if (this.pollInterval) {
        clearInterval(this.pollInterval);
        this.pollInterval = null;
      }
      this.isRunning.set(false);
    }
  }

  async saveSuite(): Promise<void> {
    this.isSaving.set(true);
    try {
      const suite = this.currentSuite();
      await this.testService.saveSuite(suite);
      alert('Test suite saved successfully!');
    } catch (err: any) {
      alert(`Failed to save: ${err.message}`);
    } finally {
      this.isSaving.set(false);
    }
  }

  addTestCase(): void {
    const newId = `tc-${Date.now()}`;
    const newTc: TestCase = {
      id: newId,
      name: 'New Automated Test Case',
      description: 'Interact with elements and verify result',
      steps: [
        { id: `s-${Date.now()}-1`, action: 'navigate', target: '/', description: 'Open page' },
        { id: `s-${Date.now()}-2`, action: 'click', target: 'button', description: 'Click button' },
      ],
    };
    this.currentSuite.update((s) => ({
      ...s,
      testCases: [...s.testCases, newTc],
    }));
    this.payloadEditorJson.update((map) => ({
      ...map,
      [newId]: '{\n  \n}',
    }));
  }

  removeTestCase(index: number): void {
    this.currentSuite.update((s) => {
      const updated = [...s.testCases];
      updated.splice(index, 1);
      return { ...s, testCases: updated };
    });
  }

  addStep(testCase: TestCase): void {
    const newStep: TestStep = {
      id: `s-${Date.now()}`,
      action: 'click',
      target: 'button',
      description: 'Click button',
    };
    testCase.steps.push(newStep);
  }

  removeStep(testCase: TestCase, stepIndex: number): void {
    testCase.steps.splice(stepIndex, 1);
  }

  togglePayloadVerification(testCase: TestCase): void {
    if (testCase.expectedPayload) {
      delete testCase.expectedPayload;
    } else {
      testCase.expectedPayload = {
        endpointMatch: '/api/',
        method: 'POST',
        expectedBody: { email: 'frontend' },
        matchMode: 'contains',
      };
      if (!this.payloadEditorJson()[testCase.id]) {
        this.payloadEditorJson.update((m) => ({
          ...m,
          [testCase.id]: '{\n  "email": "frontend"\n}',
        }));
      }
    }
  }

  updatePayloadJson(testCaseId: string, val: string): void {
    this.payloadEditorJson.update((m) => ({ ...m, [testCaseId]: val }));
  }

  openScreenshot(base64: string): void {
    this.selectedScreenshot.set(base64);
  }

  closeScreenshot(): void {
    this.selectedScreenshot.set(null);
  }

  goToEnvironments(): void {
    this.router.navigate(['/environments']);
  }
}
