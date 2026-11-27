import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { TestCase, TestSuite, TestSuiteRunResult, LiveExecutionStatus } from './test-studio.types';

@Injectable({ providedIn: 'root' })
export class TestStudioService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/test-studio';

  async runTests(data: {
    testCases: TestCase[];
    baseUrl: string;
    suiteName?: string;
    suiteId?: string;
    headless?: boolean;
    slowMo?: number;
  }): Promise<TestSuiteRunResult> {
    const res = await firstValueFrom(
      this.http.post<{ success: boolean; data: TestSuiteRunResult }>(`${this.baseUrl}/run`, data)
    );
    return res.data;
  }

  async listSuites(): Promise<TestSuite[]> {
    const res = await firstValueFrom(
      this.http.get<{ success: boolean; suites: TestSuite[] }>(`${this.baseUrl}/suites`)
    );
    return res.suites || [];
  }

  async getSuite(id: string): Promise<TestSuite> {
    const res = await firstValueFrom(
      this.http.get<{ success: boolean; suite: TestSuite }>(`${this.baseUrl}/suites/${id}`)
    );
    return res.suite;
  }

  async getSampleSuite(): Promise<TestSuite> {
    const res = await firstValueFrom(
      this.http.get<{ success: boolean; suite: TestSuite }>(`${this.baseUrl}/sample`)
    );
    return res.suite;
  }

  async saveSuite(suite: TestSuite): Promise<TestSuite> {
    const res = await firstValueFrom(
      this.http.post<{ success: boolean; suite: TestSuite }>(`${this.baseUrl}/suites`, suite)
    );
    return res.suite;
  }

  async deleteSuite(id: string): Promise<boolean> {
    const res = await firstValueFrom(
      this.http.delete<{ success: boolean }>(`${this.baseUrl}/suites/${id}`)
    );
    return res.success;
  }

  async getLiveStatus(): Promise<LiveExecutionStatus> {
    const res = await firstValueFrom(
      this.http.get<{ success: boolean; status: LiveExecutionStatus }>(`${this.baseUrl}/live-status`)
    );
    return res.status;
  }
}
