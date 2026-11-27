import { Router, Request, Response } from 'express';
import { runTestSuite, getLiveExecutionStatus, updateLiveStatus } from './runner.js';
import { listTestSuites, getTestSuite, saveTestSuite, deleteTestSuite, getDefaultSampleSuite } from './storage.js';
import { TestCase, TestSuite } from './types.js';

export function createTestStudioRouter(options?: { dataDir?: string }): Router {
  const router = Router();
  const dataDir = options?.dataDir;

  // Run test suite
  router.post('/run', async (req: Request, res: Response) => {
    try {
      const { testCases, baseUrl, suiteName, suiteId, headless, slowMo } = req.body as {
        testCases?: TestCase[];
        baseUrl?: string;
        suiteName?: string;
        suiteId?: string;
        headless?: boolean;
        slowMo?: number;
      };

      let casesToRun: TestCase[] = testCases || [];
      let targetUrl = baseUrl || '';
      let targetSuiteName = suiteName;

      // If suiteId is provided, load from storage
      if (suiteId && (!testCases || testCases.length === 0)) {
        const storedSuite = getTestSuite(suiteId, dataDir);
        if (storedSuite) {
          casesToRun = storedSuite.testCases;
          targetUrl = targetUrl || storedSuite.baseUrl;
          targetSuiteName = targetSuiteName || storedSuite.name;
        }
      }

      if (!casesToRun || casesToRun.length === 0) {
        res.status(400).json({
          success: false,
          error: 'No test cases provided to execute.',
        });
        return;
      }

      // Ensure all test cases respect the targetUrl selected by user
      if (targetUrl) {
        const cleanBase = targetUrl.trim().replace(/\/+$/, '');
        casesToRun = casesToRun.map((tc) => ({
          ...tc,
          baseUrl: cleanBase,
          steps: tc.steps.map((s) => ({
            ...s,
            target: s.action === 'navigate' && s.target ? s.target.replace(/^https?:\/\/[^\/]+/, '') : s.target,
          })),
        }));
      }

      updateLiveStatus({
        isRunning: true,
        suiteName: targetSuiteName,
        stepIndex: 0,
        totalSteps: casesToRun.reduce((acc, c) => acc + (c.steps?.length || 0), 0),
        screenshotBase64: undefined,
        currentUrl: targetUrl,
      });

      const result = await runTestSuite(casesToRun, targetUrl, targetSuiteName, { headless, slowMo });
      res.json({
        success: true,
        data: result,
      });
    } catch (err: any) {
      console.error('[Test Studio] Execution error:', err);
      res.status(500).json({
        success: false,
        error: `Failed to execute tests: ${err.message}`,
      });
    }
  });

  // Live execution status for sandbox viewer
  router.get('/live-status', (_req: Request, res: Response) => {
    res.json({ success: true, status: getLiveExecutionStatus() });
  });

  // List all suites
  router.get('/suites', (_req: Request, res: Response) => {
    try {
      const suites = listTestSuites(dataDir);
      res.json({ success: true, suites });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Get sample default suite
  router.get('/sample', (_req: Request, res: Response) => {
    res.json({ success: true, suite: getDefaultSampleSuite() });
  });

  // Get specific suite
  router.get('/suites/:id', (req: Request, res: Response) => {
    const suite = getTestSuite(req.params.id, dataDir);
    if (!suite) {
      res.status(404).json({ success: false, error: 'Test suite not found.' });
      return;
    }
    res.json({ success: true, suite });
  });

  // Save suite
  router.post('/suites', (req: Request, res: Response) => {
    try {
      const suite = req.body as TestSuite;
      if (!suite || !suite.name || !Array.isArray(suite.testCases)) {
        res.status(400).json({ success: false, error: 'Invalid test suite format.' });
        return;
      }
      const saved = saveTestSuite(suite, dataDir);
      res.status(201).json({ success: true, suite: saved });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // Delete suite
  router.delete('/suites/:id', (req: Request, res: Response) => {
    const deleted = deleteTestSuite(req.params.id, dataDir);
    res.json({ success: deleted });
  });

  return router;
}
