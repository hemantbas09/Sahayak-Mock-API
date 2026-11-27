import fs from 'node:fs';
import puppeteer, { Browser } from 'puppeteer-core';

export function findBrowserExecutable(): string {
  // 1. Explicit env override
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }

  // 2. Candidate paths by OS
  const localAppData = process.env.LOCALAPPDATA || '';
  const programFiles = process.env['ProgramFiles'] || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

  const candidatePaths = [
    // Windows Chrome
    `${programFiles}\\Google\\Chrome\\Application\\chrome.exe`,
    `${programFilesX86}\\Google\\Chrome\\Application\\chrome.exe`,
    `${localAppData}\\Google\\Chrome\\Application\\chrome.exe`,

    // Windows Edge
    `${programFilesX86}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${programFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${localAppData}\\Microsoft\\Edge\\Application\\msedge.exe`,

    // Linux
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',

    // macOS
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ];

  for (const candidate of candidatePaths) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    'No compatible browser executable (Google Chrome or Microsoft Edge) was found on the system. ' +
      'Please install Chrome/Edge or set CHROME_PATH environment variable.'
  );
}

export interface LaunchBrowserOptions {
  headless?: boolean;
  slowMo?: number;
}

export async function launchTestBrowser(options?: LaunchBrowserOptions): Promise<Browser> {
  const executablePath = findBrowserExecutable();
  
  // Explicit option > Environment variable > Default false (headed live mode)
  const envHeadless = process.env.TEST_HEADLESS?.trim().toLowerCase();
  const isHeadless = options?.headless !== undefined
    ? options.headless
    : (envHeadless === 'true' ? true : false);

  const slowMo = options?.slowMo !== undefined
    ? options.slowMo
    : (isHeadless ? 0 : 100);

  return puppeteer.launch({
    executablePath,
    headless: isHeadless,
    slowMo,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-position=680,40',
      '--window-size=1220,1000',
    ],
    defaultViewport: isHeadless ? { width: 1280, height: 800 } : null,
  });
}
