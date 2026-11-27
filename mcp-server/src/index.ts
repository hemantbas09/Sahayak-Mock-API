#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import dotenv from 'dotenv';
import { SahayakApiClient } from './client.js';
import { scaffoldFeatureEndpoints } from './tools/scaffold.js';
import { listEnvironmentsTool, getEnvironmentTool, createEnvironmentTool } from './tools/environments.js';
import { addRouteTool, addResponseVariationTool } from './tools/routes.js';
import { exportMockoonTool, importMockoonTool } from './tools/mockoon.js';
import { testMockEndpointTool } from './tools/test-mock.js';
import { runFrontendTestsTool, listTestSuitesTool, saveTestSuiteTool } from './tools/frontend-tests.js';

dotenv.config();

const client = new SahayakApiClient({
  baseUrl: process.env.SAHAYAK_API_URL,
  adminUser: process.env.SAHAYAK_ADMIN_USER,
  adminPass: process.env.SAHAYAK_ADMIN_PASS,
  token: process.env.SAHAYAK_API_TOKEN,
  dataDir: process.env.DATA_DIR,
});

const server = new McpServer({
  name: 'sahayak-mcp',
  version: '1.0.0',
});

// Tool 1: Scaffold Feature Endpoints
server.tool(
  'sahayak_scaffold_feature',
  'Automatically generate and scaffold comprehensive Mockoon-compatible mock endpoints (GET, POST, PUT, DELETE, errors, latency, JSON schemas) for any feature you are building. Outputs ready-to-test mock APIs and exports a Mockoon JSON file.',
  {
    featureName: z.string().describe("Name of the feature (e.g. 'Payment Gateway', 'Auth', 'Invoices', 'User Profile')"),
    environmentName: z.string().optional().describe("Mockoon environment name (defaults to '<featureName> Mocks')"),
    port: z.number().optional().describe('Port to run the mock server on (default 3001)'),
    endpointPrefix: z.string().optional().describe("Endpoint prefix like 'api' or 'api/v1'"),
    exportFilePath: z.string().optional().describe("File path to write the Mockoon JSON file (e.g. './mockoon-feature.json')"),
    endpoints: z
      .array(
        z.object({
          method: z.enum(['get', 'post', 'put', 'patch', 'delete']).describe('HTTP Method'),
          endpoint: z.string().describe("Endpoint path, e.g. 'users', 'users/:id', 'orders'"),
          documentation: z.string().optional().describe('Documentation summary for this endpoint'),
          statusCode: z.number().optional().describe('HTTP status code (default 200, or 201 for POST)'),
          body: z.string().optional().describe("Response JSON body or Mockoon Faker template (e.g. '{\"id\": \"{{faker 'string.uuid'}}\"}')"),
          latency: z.number().optional().describe('Simulated network latency in milliseconds'),
          payloadSchema: z.string().optional().describe('JSON Schema string to validate incoming request body'),
          generateErrorResponses: z
            .boolean()
            .optional()
            .describe('If true, auto-generates 400 Bad Request, 404 Not Found, and 500 Error responses triggered by ?mock_error=<code>'),
          errorResponses: z
            .array(
              z.object({
                statusCode: z.number(),
                label: z.string().optional(),
                body: z.string().optional(),
                ruleTarget: z.enum(['query', 'headers', 'body']).optional(),
                ruleProperty: z.string().optional(),
                ruleValue: z.string().optional(),
              })
            )
            .optional()
            .describe('Custom error responses with trigger rules'),
        })
      )
      .describe('List of endpoints to scaffold for this feature'),
  },
  async (args) => {
    try {
      const result = await scaffoldFeatureEndpoints(client, args);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to scaffold feature endpoints: ${err.message}` }],
      };
    }
  }
);

// Tool 2: List Environments
server.tool(
  'sahayak_list_environments',
  'List all mock environments in Sahayak / local data directory with their IDs, names, ports, and route counts.',
  {},
  async () => {
    try {
      const result = await listEnvironmentsTool(client);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to list environments: ${err.message}` }],
      };
    }
  }
);

// Tool 3: Get Environment Details
server.tool(
  'sahayak_get_environment',
  'Get full details of a specific mock environment including all its routes, methods, and configurations by ID or name.',
  {
    identifier: z.string().describe('Environment UUID or Name'),
  },
  async (args) => {
    try {
      const result = await getEnvironmentTool(client, args.identifier);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to get environment: ${err.message}` }],
      };
    }
  }
);

// Tool 4: Create Environment
server.tool(
  'sahayak_create_environment',
  'Create a new mock environment in Sahayak.',
  {
    name: z.string().describe('Environment name'),
    port: z.number().optional().describe('Port number (default 3001)'),
    endpointPrefix: z.string().optional().describe("Prefix for routes, e.g. 'api'"),
  },
  async (args) => {
    try {
      const result = await createEnvironmentTool(client, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to create environment: ${err.message}` }],
      };
    }
  }
);

// Tool 5: Add or Update Route
server.tool(
  'sahayak_add_route',
  'Add or update an individual mock route in an existing environment.',
  {
    environmentIdOrName: z.string().describe('Environment UUID or Name'),
    method: z.enum(['get', 'post', 'put', 'patch', 'delete']).describe('HTTP Method'),
    endpoint: z.string().describe("Endpoint path, e.g. 'users/:id'"),
    documentation: z.string().optional().describe('Description of route'),
    statusCode: z.number().optional().describe('HTTP status code (default 200)'),
    body: z.string().optional().describe('Response body JSON or text'),
    latency: z.number().optional().describe('Latency in milliseconds'),
    payloadSchema: z.string().optional().describe('JSON Schema string for request body validation'),
  },
  async (args) => {
    try {
      const result = await addRouteTool(client, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to add route: ${err.message}` }],
      };
    }
  }
);

// Tool 6: Add Response Variation
server.tool(
  'sahayak_add_response_variation',
  'Add a conditional response variation (e.g. error case, rule-based response) to an existing mock route.',
  {
    environmentIdOrName: z.string().describe('Environment UUID or Name'),
    routeEndpoint: z.string().describe("Endpoint path, e.g. 'users/:id'"),
    method: z.enum(['get', 'post', 'put', 'patch', 'delete']).describe('HTTP Method'),
    label: z.string().describe("Response label, e.g. '404 - Not Found'"),
    statusCode: z.number().describe('HTTP status code'),
    body: z.string().describe('Response body'),
    ruleTarget: z.enum(['query', 'headers', 'body']).optional().describe('Where to look for trigger condition'),
    ruleProperty: z.string().optional().describe('Parameter or property name (e.g. "error")'),
    ruleValue: z.string().optional().describe('Value to match (e.g. "404")'),
    latency: z.number().optional().describe('Latency in milliseconds'),
  },
  async (args) => {
    try {
      const result = await addResponseVariationTool(client, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to add response variation: ${err.message}` }],
      };
    }
  }
);

// Tool 7: Export Mockoon File
server.tool(
  'sahayak_export_mockoon',
  'Export a Sahayak environment to a clean, 100% Mockoon Desktop compatible JSON file.',
  {
    environmentIdOrName: z.string().describe('Environment UUID or Name'),
    outputPath: z.string().describe("Target file path, e.g. './mockoon-export.json'"),
  },
  async (args) => {
    try {
      const result = await exportMockoonTool(client, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to export Mockoon file: ${err.message}` }],
      };
    }
  }
);

// Tool 8: Import Mockoon File
server.tool(
  'sahayak_import_mockoon',
  'Import an existing Mockoon Desktop JSON file into Sahayak.',
  {
    filePath: z.string().describe('Path to the Mockoon JSON file'),
    overrideName: z.string().optional().describe('Optional name to override in imported environment'),
  },
  async (args) => {
    try {
      const result = await importMockoonTool(client, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to import Mockoon file: ${err.message}` }],
      };
    }
  }
);

// Tool 9: Test Mock Endpoint
server.tool(
  'sahayak_test_mock_endpoint',
  'Test a live mock endpoint via HTTP and return status, latency, headers, and response payload.',
  {
    url: z.string().describe("Full URL to test, e.g. 'http://localhost:3001/api/users'"),
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).optional().describe('HTTP Method (default GET)'),
    headers: z.record(z.string()).optional().describe('Request headers'),
    body: z.string().optional().describe('Request body for POST/PUT/PATCH'),
  },
  async (args) => {
    try {
      const result = await testMockEndpointTool(client, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to test mock endpoint: ${err.message}` }],
      };
    }
  }
);

// Tool 10: Run Frontend Automated Tests
server.tool(
  'sahayak_run_frontend_tests',
  'Execute automated end-to-end frontend tests in a real browser. When headless is false (the default), Chrome pops up visibly on screen so you can watch forms being filled, buttons clicked, and navigation live in real time like a human tester.',
  {
    baseUrl: z.string().describe("Target application base URL, e.g. 'http://localhost:4200' or 'http://localhost:4000'"),
    suiteId: z.string().optional().describe("ID of an existing saved test suite to run (e.g. 'login-suite', 'sample-suite-1'). If provided, testCases is optional."),
    suiteName: z.string().optional().describe('Name of the test suite'),
    headless: z
      .boolean()
      .optional()
      .default(false)
      .describe('Set to false (default) to watch Chrome open visibly on your screen and see clicks & typing live. Set to true to run in the background silently.'),
    slowMo: z
      .number()
      .optional()
      .default(100)
      .describe('Delay in ms between browser actions (default 100ms) so you can clearly watch each keystroke and button click live.'),
    testCases: z
      .array(
        z.object({
          name: z.string().describe('Test case name'),
          description: z.string().optional(),
          baseUrl: z.string().optional(),
          steps: z.array(
            z.object({
              action: z.enum(['navigate', 'click', 'type', 'wait', 'select', 'clear']).describe('Browser action to perform'),
              target: z.string().optional().describe('CSS selector (e.g. "#submit-btn", "input#email") or URL path (e.g. "/login")'),
              value: z.string().optional().describe('Text to type or wait duration in ms'),
              description: z.string().optional(),
            })
          ).describe('Step-by-step actions like navigation, typing, and clicking buttons'),
          expectedUrl: z.string().optional().describe('Expected substring in final page URL'),
          expectedText: z.string().optional().describe('Expected text that should appear on the screen'),
          expectedPayload: z
            .object({
              endpointMatch: z.string().describe('API endpoint to intercept, e.g. "/api/auth/login" or "/checkout"'),
              method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).describe('HTTP method of the request'),
              expectedBody: z.record(z.any()).optional().describe('Expected JSON payload object or fields to verify'),
              matchMode: z.enum(['contains', 'exact']).optional().describe('Whether to check that expected fields are contained or exact match'),
            })
            .optional()
            .describe('Verifies that clicking the button fired an API call with this exact payload'),
        })
      )
      .optional()
      .describe('List of test cases to run. Optional if suiteId is provided.'),
  },
  async (args) => {
    try {
      const result = await runFrontendTestsTool(client, args as any);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to run frontend tests: ${err.message}` }],
      };
    }
  }
);

// Tool 11: List Saved Test Suites
server.tool(
  'sahayak_list_test_suites',
  'List all saved automated test suites in Sahayak (e.g. login-suite, push-banner-suite, etc.) along with their test cases and base URLs.',
  {},
  async () => {
    try {
      const result = await listTestSuitesTool(client);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to list test suites: ${err.message}` }],
      };
    }
  }
);

// Tool 12: Save Automated Test Suite
server.tool(
  'sahayak_save_test_suite',
  'Save a reusable automated test suite into Sahayak Test Studio (for any office project, feature, or web app) so it can be viewed and executed from both AI and the Test Studio UI anytime.',
  {
    id: z.string().optional().describe("Unique identifier for the suite (e.g. 'bankxp-transfer-suite', 'admin-banner-suite')"),
    name: z.string().describe("Descriptive name of the test suite (e.g. 'BankXP Fund Transfer Feature Tests')"),
    description: z.string().optional().describe('Detailed description of feature scenarios tested'),
    baseUrl: z.string().describe("Target application base URL, e.g. 'http://localhost:4200' or 'http://localhost:3000'"),
    testCases: z.array(
      z.object({
        name: z.string().describe('Test case name'),
        description: z.string().optional(),
        baseUrl: z.string().optional(),
        steps: z.array(
          z.object({
            action: z.enum(['navigate', 'click', 'type', 'wait', 'select', 'clear']).describe('Browser action to perform'),
            target: z.string().optional().describe('CSS selector (e.g. "#submit-btn", "input#account") or URL path (e.g. "/transfer")'),
            value: z.string().optional().describe('Text to type or wait duration in ms'),
            description: z.string().optional(),
          })
        ),
        expectedUrl: z.string().optional().describe('Expected substring in final page URL'),
        expectedText: z.string().optional().describe('Expected text that should appear on the screen'),
        expectedPayload: z
          .object({
            endpointMatch: z.string().describe('API endpoint to intercept, e.g. "/api/v1/transfer"'),
            method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).describe('HTTP method'),
            expectedBody: z.record(z.any()).optional().describe('Expected payload JSON fields'),
            matchMode: z.enum(['contains', 'exact']).optional(),
          })
          .optional(),
      })
    ).describe('List of test cases to include in this suite'),
  },
  async (args) => {
    try {
      const result = await saveTestSuiteTool(client, args as any);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (err: any) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to save test suite: ${err.message}` }],
      };
    }
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[Sahayak MCP Server] Running on stdio transport.');
}

main().catch((err) => {
  console.error('[Sahayak MCP Server] Fatal error:', err);
  process.exit(1);
});
