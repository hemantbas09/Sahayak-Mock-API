import { Browser, Page } from 'puppeteer-core';
import { launchTestBrowser, LaunchBrowserOptions } from './browser.js';
import {
  TestCase,
  TestCaseResult,
  TestStep,
  TestStepResult,
  TestSuiteRunResult,
  PayloadVerificationResult,
  ExpectedPayloadAssertion,
} from './types.js';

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

let globalLiveStatus: LiveExecutionStatus = {
  isRunning: false,
  stepIndex: 0,
  totalSteps: 0,
};

export function getLiveExecutionStatus(): LiveExecutionStatus {
  return globalLiveStatus;
}

export function updateLiveStatus(status: Partial<LiveExecutionStatus>) {
  globalLiveStatus = { ...globalLiveStatus, ...status };
}

/** Injects a visible animated virtual mouse pointer into the page */
async function injectMouseTracker(page: Page) {
  await page.evaluate(() => {
    if (document.getElementById('__sahayak_mouse_tracker__')) return;
    const box = document.createElement('div');
    box.id = '__sahayak_mouse_tracker__';
    box.style.position = 'fixed';
    box.style.top = '120px';
    box.style.left = '120px';
    box.style.width = '28px';
    box.style.height = '28px';
    box.style.zIndex = '9999999';
    box.style.pointerEvents = 'none';
    box.style.transition = 'left 0.38s cubic-bezier(0.22, 1, 0.36, 1), top 0.38s cubic-bezier(0.22, 1, 0.36, 1), transform 0.15s ease';
    box.style.transform = 'translate(-2px, -2px)';
    box.innerHTML = `
      <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 6px rgba(0,0,0,0.6));">
        <path d="M5 3L14 24L17.5 15.5L26 12L5 3Z" fill="#ef4444" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
      </svg>
      <div style="position: absolute; width: 8px; height: 8px; background: #38bdf8; border-radius: 50%; left: 3px; top: 3px; box-shadow: 0 0 8px #38bdf8;"></div>
    `;
    document.body.appendChild(box);
  }).catch(() => {});
}

/** Smoothly glides the visible mouse pointer to the targeted element */
async function moveMouseToElement(page: Page, selector: string) {
  await injectMouseTracker(page);
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const tracker = document.getElementById('__sahayak_mouse_tracker__');
    if (el && tracker) {
      const rect = el.getBoundingClientRect();
      const x = rect.left + Math.min(rect.width / 2, 70);
      const y = rect.top + rect.height / 2;
      tracker.style.left = `${x}px`;
      tracker.style.top = `${y}px`;
    }
  }, selector).catch(() => {});
  await new Promise((r) => setTimeout(r, 380));
}

/** Animates a physical mouse click with an expanding ripple wave */
async function animateMouseClick(page: Page) {
  await page.evaluate(() => {
    const tracker = document.getElementById('__sahayak_mouse_tracker__');
    if (tracker) {
      tracker.style.transform = 'translate(-2px, -2px) scale(0.72)';
      const ripple = document.createElement('div');
      ripple.style.position = 'fixed';
      ripple.style.left = tracker.style.left;
      ripple.style.top = tracker.style.top;
      ripple.style.width = '36px';
      ripple.style.height = '36px';
      ripple.style.transform = 'translate(-50%, -50%) scale(0.2)';
      ripple.style.borderRadius = '50%';
      ripple.style.border = '3px solid #ef4444';
      ripple.style.background = 'rgba(239, 68, 68, 0.35)';
      ripple.style.boxShadow = '0 0 15px rgba(239, 68, 68, 0.85)';
      ripple.style.zIndex = '9999998';
      ripple.style.pointerEvents = 'none';
      ripple.style.transition = 'all 0.4s ease-out';
      document.body.appendChild(ripple);
      setTimeout(() => {
        ripple.style.transform = 'translate(-50%, -50%) scale(2.2)';
        ripple.style.opacity = '0';
      }, 15);
      setTimeout(() => ripple.remove(), 450);
    }
  }).catch(() => {});
  await new Promise((r) => setTimeout(r, 180));
  await page.evaluate(() => {
    const tracker = document.getElementById('__sahayak_mouse_tracker__');
    if (tracker) tracker.style.transform = 'translate(-2px, -2px) scale(1)';
  }).catch(() => {});
}

interface InterceptedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  postData?: string;
  timestamp: number;
}

/**
 * Deeply compares expected payload fields against actual captured payload.
 */
function verifyPayload(
  capturedRequests: InterceptedCall[],
  assertion: ExpectedPayloadAssertion
): PayloadVerificationResult {
  const matches = capturedRequests.filter(
    (req) =>
      req.method.toUpperCase() === assertion.method.toUpperCase() &&
      req.url.toLowerCase().includes(assertion.endpointMatch.toLowerCase())
  );

  if (matches.length === 0) {
    return {
      captured: false,
      endpoint: assertion.endpointMatch,
      method: assertion.method,
      expectedPayload: assertion.expectedBody,
      matched: false,
      mismatches: [
        `No ${assertion.method.toUpperCase()} request to '${assertion.endpointMatch}' was triggered by the frontend.`,
      ],
    };
  }

  // Use the latest matching request
  const targetReq = matches[matches.length - 1];
  let parsedCaptured: any = null;

  try {
    parsedCaptured = targetReq.postData ? JSON.parse(targetReq.postData) : null;
  } catch {
    parsedCaptured = targetReq.postData;
  }

  let expectedObj: any = assertion.expectedBody;
  if (typeof expectedObj === 'string') {
    try {
      expectedObj = JSON.parse(expectedObj);
    } catch {
      // Keep as string
    }
  }

  const mismatches: string[] = [];

  if (expectedObj && typeof expectedObj === 'object' && parsedCaptured && typeof parsedCaptured === 'object') {
    for (const [key, expectedVal] of Object.entries(expectedObj)) {
      if (!(key in parsedCaptured)) {
        mismatches.push(`Missing field '${key}' in outgoing payload. Expected: ${JSON.stringify(expectedVal)}`);
      } else {
        const actualVal = parsedCaptured[key];
        const expectedStr = JSON.stringify(expectedVal);
        const actualStr = JSON.stringify(actualVal);
        if (expectedStr !== actualStr) {
          mismatches.push(
            `Field '${key}' mismatch: expected ${expectedStr}, but got ${actualStr}`
          );
        }
      }
    }
  } else if (expectedObj !== undefined && expectedObj !== null) {
    if (JSON.stringify(expectedObj) !== JSON.stringify(parsedCaptured)) {
      mismatches.push(
        `Payload mismatch: expected ${JSON.stringify(expectedObj)}, but got ${JSON.stringify(parsedCaptured)}`
      );
    }
  }

  return {
    captured: true,
    endpoint: targetReq.url,
    method: targetReq.method,
    capturedPayload: parsedCaptured,
    expectedPayload: expectedObj,
    matched: mismatches.length === 0,
    mismatches,
  };
}

export async function executeSingleTestCase(
  page: Page,
  testCase: TestCase,
  defaultBaseUrl: string,
  isHeadless = false,
  stepOffset = 0,
  totalSuiteSteps = 0
): Promise<TestCaseResult> {
  const startTime = Date.now();
  const stepResults: TestStepResult[] = [];
  const interceptedCalls: InterceptedCall[] = [];
  const baseUrl = (defaultBaseUrl || testCase.baseUrl || '').replace(/\/+$/, '');

  let finalScreenshot = '';
  let overallError: string | undefined;

  // Intercept all network calls to record payloads and avoid network hangs
  const requestHandler = (req: any) => {
    try {
      interceptedCalls.push({
        url: req.url(),
        method: req.method(),
        headers: req.headers(),
        postData: req.postData(),
        timestamp: Date.now(),
      });
      if (!req.isInterceptResolutionHandled?.()) {
        req.continue().catch(() => {});
      }
    } catch {
      // Ignore if handled
    }
  };

  page.on('request', requestHandler);

  try {
    try {
      await page.setRequestInterception(true);
    } catch {
      // Already enabled on reused page
    }

    for (let sIdx = 0; sIdx < testCase.steps.length; sIdx++) {
      const step = testCase.steps[sIdx];
      const stepStart = Date.now();
      const currentGlobalStep = stepOffset + sIdx + 1;

      updateLiveStatus({
        isRunning: true,
        testCaseName: testCase.name,
        stepIndex: currentGlobalStep,
        totalSteps: totalSuiteSteps || testCase.steps.length,
        action: step.action,
        target: step.target,
        description: step.description || `${step.action} on ${step.target || ''}`,
        currentUrl: page.url(),
      });

      try {
        switch (step.action) {
          case 'navigate': {
            const rawTarget = (step.target || '/').trim();
            let fullUrl: string;

            // Strip any hardcoded external host (e.g. vercel) if baseUrl is provided
            if (rawTarget.startsWith('http://') || rawTarget.startsWith('https://')) {
              try {
                const targetObj = new URL(rawTarget);
                if (baseUrl) {
                  fullUrl = `${baseUrl}${targetObj.pathname}${targetObj.search}`;
                } else {
                  fullUrl = rawTarget;
                }
              } catch {
                fullUrl = rawTarget;
              }
            } else {
              fullUrl = `${baseUrl}${rawTarget.startsWith('/') ? '' : '/'}${rawTarget}`;
            }

            await page.goto(fullUrl, { waitUntil: 'domcontentloaded', timeout: 12000 });
            await injectMouseTracker(page);
            if (!isHeadless) {
              await new Promise((r) => setTimeout(r, 400));
            }
            stepResults.push({
              stepId: step.id,
              action: 'navigate',
              target: fullUrl,
              status: 'PASSED',
              durationMs: Date.now() - stepStart,
            });
            break;
          }

          case 'type': {
            if (!step.target) throw new Error('Missing target selector for type step');
            await page.waitForSelector(step.target, { timeout: 6000 });

            // 1. Move visible mouse tracker to input & click to focus
            await moveMouseToElement(page, step.target);
            await animateMouseClick(page);

            // 2. Visual highlight for live human tester effect + typing indicator
            await page.evaluate((sel, val) => {
              const el = document.querySelector(sel) as HTMLElement;
              if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.style.outline = '3px solid #3b82f6';
                el.style.boxShadow = '0 0 16px rgba(59, 130, 246, 0.7)';
                el.style.transition = 'all 0.25s ease';

                const rect = el.getBoundingClientRect();
                const badge = document.createElement('div');
                badge.id = '__sahayak_typing_badge__';
                badge.textContent = `⌨️ TYPING: "${val}"`;
                badge.style.position = 'fixed';
                badge.style.left = `${rect.left + rect.width / 2}px`;
                badge.style.top = `${Math.max(8, rect.top - 28)}px`;
                badge.style.transform = 'translateX(-50%)';
                badge.style.background = '#2563eb';
                badge.style.color = '#ffffff';
                badge.style.fontWeight = '600';
                badge.style.fontSize = '11px';
                badge.style.padding = '3px 8px';
                badge.style.borderRadius = '12px';
                badge.style.boxShadow = '0 2px 8px rgba(0,0,0,0.4)';
                badge.style.zIndex = '999999';
                badge.style.pointerEvents = 'none';
                document.body.appendChild(badge);
              }
            }, step.target, step.value || '').catch(() => {});

            // Clear existing value if any
            await page.$eval(step.target, (el: any) => {
              if ('value' in el) el.value = '';
            });

            // Realistic typing speed
            await page.type(step.target, step.value || '', { delay: 50 });

            // Remove typing badge & show success green border
            await page.evaluate((sel) => {
              const badge = document.getElementById('__sahayak_typing_badge__');
              if (badge) badge.remove();
              const el = document.querySelector(sel) as HTMLElement;
              if (el) {
                el.style.outline = '2px solid #10b981';
                el.style.boxShadow = '0 0 8px rgba(16, 185, 129, 0.4)';
              }
            }, step.target).catch(() => {});

            if (!isHeadless) {
              await new Promise((r) => setTimeout(r, 200));
            }

            stepResults.push({
              stepId: step.id,
              action: 'type',
              target: step.target,
              message: `Typed "${step.value ?? ''}"`,
              status: 'PASSED',
              durationMs: Date.now() - stepStart,
            });
            break;
          }

          case 'click': {
            if (!step.target) throw new Error('Missing target selector for click step');
            await page.waitForSelector(step.target, { timeout: 6000 });

            // 1. Move visible mouse tracker smoothly to the button
            await moveMouseToElement(page, step.target);

            // 2. Highlight button & scroll into view
            await page.evaluate((sel) => {
              const el = document.querySelector(sel) as HTMLElement;
              if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                el.style.outline = '3px solid #f59e0b';
                el.style.boxShadow = '0 0 16px rgba(245, 158, 11, 0.85)';
                el.style.transform = 'scale(1.03)';
                el.style.transition = 'all 0.2s ease';
              }
            }, step.target).catch(() => {});

            await new Promise((r) => setTimeout(r, 300));

            // 2. Animate physical button press + show floating "CLICKED!" badge
            await page.evaluate((sel) => {
              const el = document.querySelector(sel) as HTMLElement;
              if (el) {
                el.style.transform = 'scale(0.94)';
                el.style.boxShadow = '0 0 25px rgba(239, 68, 68, 0.95)';
                el.style.outline = '3px solid #ef4444';

                const rect = el.getBoundingClientRect();
                const badge = document.createElement('div');
                badge.id = '__sahayak_click_badge__';
                badge.textContent = '🖱️ BUTTON CLICKED!';
                badge.style.position = 'fixed';
                badge.style.left = `${rect.left + rect.width / 2}px`;
                badge.style.top = `${Math.max(8, rect.top - 32)}px`;
                badge.style.transform = 'translateX(-50%)';
                badge.style.background = '#ef4444';
                badge.style.color = '#ffffff';
                badge.style.fontWeight = '700';
                badge.style.fontSize = '12px';
                badge.style.padding = '4px 10px';
                badge.style.borderRadius = '16px';
                badge.style.boxShadow = '0 4px 14px rgba(0,0,0,0.5)';
                badge.style.zIndex = '999999';
                badge.style.pointerEvents = 'none';
                document.body.appendChild(badge);
              }
            }, step.target).catch(() => {});

            // Capture live snapshot so user sees the button pressed in the sandbox viewer
            try {
              const shot = await page.screenshot({ encoding: 'base64' });
              updateLiveStatus({
                currentUrl: page.url(),
                screenshotBase64: shot.toString(),
                description: `🖱️ Clicked ${step.target} [BUTTON PRESSED ✓]`,
              });
            } catch {}

            // 3. Actually execute the browser click event
            await page.click(step.target);

            // Hold briefly so user visually sees the button pressed state
            await new Promise((r) => setTimeout(r, 450));

            // 4. Remove click badge & turn button border green (successful click)
            await page.evaluate((sel) => {
              const badge = document.getElementById('__sahayak_click_badge__');
              if (badge) badge.remove();
              const el = document.querySelector(sel) as HTMLElement;
              if (el) {
                el.style.transform = 'scale(1)';
                el.style.outline = '2px solid #10b981';
                el.style.boxShadow = '0 0 10px rgba(16, 185, 129, 0.5)';
              }
            }, step.target).catch(() => {});

            await new Promise((r) => setTimeout(r, 300));

            stepResults.push({
              stepId: step.id,
              action: 'click',
              target: step.target,
              status: 'PASSED',
              durationMs: Date.now() - stepStart,
            });
            break;
          }

          case 'wait': {
            const ms = parseInt(step.value || '1000', 10);
            await new Promise((r) => setTimeout(r, ms));
            stepResults.push({
              stepId: step.id,
              action: 'wait',
              message: `Waited ${ms}ms`,
              status: 'PASSED',
              durationMs: Date.now() - stepStart,
            });
            break;
          }

          case 'select': {
            if (!step.target) throw new Error('Missing target selector for select step');
            await page.waitForSelector(step.target, { timeout: 6000 });
            await page.select(step.target, step.value || '');
            stepResults.push({
              stepId: step.id,
              action: 'select',
              target: step.target,
              message: `Selected value "${step.value ?? ''}"`,
              status: 'PASSED',
              durationMs: Date.now() - stepStart,
            });
            break;
          }

          default:
            throw new Error(`Unsupported action: ${step.action}`);
        }

        // Live screenshot for sandbox preview
        try {
          const shotBuffer = await page.screenshot({ encoding: 'base64' });
          updateLiveStatus({
            currentUrl: page.url(),
            screenshotBase64: shotBuffer.toString(),
          });
        } catch {}
      } catch (err: any) {
        stepResults.push({
          stepId: step.id,
          action: step.action,
          target: step.target,
          status: 'FAILED',
          message: err.message,
          durationMs: Date.now() - stepStart,
        });
        overallError = `Step failed (${step.action} on ${step.target || ''}): ${err.message}`;
        break; // Stop running remaining steps in this test case
      }
    }

    // Wait a brief moment for any pending network requests after clicks
    await new Promise((r) => setTimeout(r, 500));

    // Capture screenshot of final state
    try {
      const buffer = await page.screenshot({ encoding: 'base64' });
      finalScreenshot = buffer.toString();
    } catch {
      // Ignore screenshot error
    }

    // Run Assertions
    let payloadResult: PayloadVerificationResult | undefined;
    if (testCase.expectedPayload) {
      payloadResult = verifyPayload(interceptedCalls, testCase.expectedPayload);
    }

    const currentUrl = page.url();
    let urlMatched: boolean | undefined;
    if (testCase.expectedUrl) {
      urlMatched = currentUrl.toLowerCase().includes(testCase.expectedUrl.toLowerCase());
    }

    let textMatched: boolean | undefined;
    if (testCase.expectedText) {
      const pageText = await page.evaluate(() => document.body.innerText || '');
      textMatched = pageText.toLowerCase().includes(testCase.expectedText.toLowerCase());
    }

    // Determine overall status
    let testPassed = !overallError;
    if (payloadResult && !payloadResult.matched) {
      testPassed = false;
      if (!overallError) {
        overallError = `Payload verification failed: ${payloadResult.mismatches.join('; ')}`;
      }
    }
    if (urlMatched === false) {
      testPassed = false;
      if (!overallError) {
        overallError = `Expected URL to contain '${testCase.expectedUrl}', but got '${currentUrl}'`;
      }
    }
    if (textMatched === false) {
      testPassed = false;
      if (!overallError) {
        overallError = `Expected text '${testCase.expectedText}' was not found on the page`;
      }
    }

    return {
      testCaseId: testCase.id,
      testCaseName: testCase.name,
      status: testPassed ? 'PASSED' : 'FAILED',
      durationMs: Date.now() - startTime,
      steps: stepResults,
      payloadVerification: payloadResult,
      uiVerification: {
        urlMatched,
        actualUrl: currentUrl,
        textMatched,
        expectedText: testCase.expectedText,
      },
      screenshotBase64: finalScreenshot,
      error: overallError,
    };
  } finally {
    page.off('request', requestHandler);
  }
}

export async function runTestSuite(
  testCases: TestCase[],
  baseUrl: string,
  suiteName?: string,
  options?: LaunchBrowserOptions
): Promise<TestSuiteRunResult> {
  const startTime = Date.now();
  const browser = await launchTestBrowser(options);
  const results: TestCaseResult[] = [];

  try {
    // 1. Get primary page that opened with Chrome (avoids blank about:blank tabs)
    const existingPages = await browser.pages();
    const mainPage = existingPages.length > 0 ? existingPages[0] : await browser.newPage();

    // 2. FIRST: Immediately open the target web application URL on the side!
    if (baseUrl) {
      const cleanBase = baseUrl.trim();
      try {
        await mainPage.goto(cleanBase, { waitUntil: 'domcontentloaded', timeout: 15000 });
        if (options?.headless === false) {
          await new Promise((r) => setTimeout(r, 700));
        }
      } catch (err: any) {
        console.warn(`[Runner] Initial navigation to baseUrl '${cleanBase}':`, err.message);
      }
    }

    // 3. Automatically run all test cases in the open browser window
    const totalSuiteSteps = testCases.reduce((acc, c) => acc + (c.steps?.length || 0), 0);
    let cumulativeStepCount = 0;

    for (const tc of testCases) {
      const res = await executeSingleTestCase(
        mainPage,
        tc,
        baseUrl,
        options?.headless,
        cumulativeStepCount,
        totalSuiteSteps
      );
      results.push(res);
      cumulativeStepCount += tc.steps?.length || 0;
    }
  } finally {
    updateLiveStatus({ isRunning: false });
    // Keep browser visible briefly at end so tester can see the final state
    if (options?.headless === false) {
      await new Promise((r) => setTimeout(r, 1200));
    }
    await browser.close().catch(() => {});
  }

  const passedCount = results.filter((r) => r.status === 'PASSED').length;
  const failedCount = results.filter((r) => r.status === 'FAILED').length;

  return {
    suiteName: suiteName || 'Frontend Test Suite',
    baseUrl,
    totalTests: results.length,
    passedCount,
    failedCount,
    durationMs: Date.now() - startTime,
    results,
  };
}
