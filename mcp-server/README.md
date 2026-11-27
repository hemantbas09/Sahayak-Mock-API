# Sahayak MCP Server (Model Context Protocol)

Connects **AI assistants** (Cursor, Claude Desktop, Antigravity, Claude Code, Cline) directly to **Sahayak & Mockoon** to automatically scaffold and manage realistic mock APIs for any feature you develop.

---

## 🌟 Why Use This?

When building features (authentication, e-commerce, user profiles, invoices, dashboards), you no longer need to manually write mock JSON or configure mock servers:

1. **Ask your AI**:  
   > *"I'm building an invoice management feature with list, create, pay, and PDF download. Scaffold all mock endpoints in Mockoon with realistic data and error variations."*
2. **AI invokes Sahayak MCP**:  
   - Automatically registers routes in your **Sahayak Web Dashboard** (Render or local).
   - Generates Mockoon-compatible templating (`{{faker 'string.uuid'}}`, `{{faker 'number.int'}}`).
   - Automatically creates status codes (200, 201), JSON Schema validation, and error test branches (`?mock_error=400`, `?mock_error=404`, `?mock_error=500`).
   - Exports a clean `.json` file that opens directly in **Mockoon Desktop**.

---

## 🚀 Quick Setup

### 1. Build the MCP Server
From the repository root:
```bash
npm run build:mcp
```
Or inside `mcp-server/`:
```bash
cd mcp-server
npm install
npm run build
```

---

## 🔌 Connecting to Your AI Client

### Option A: Cursor
The `.cursor/mcp.json` file is already created in the repository root. If configuring globally in Cursor (`Settings -> MCP`):

```json
{
  "mcpServers": {
    "sahayak": {
      "command": "node",
      "args": ["<FULL_PATH_TO_REPO>/mcp-server/dist/index.js"],
      "env": {
        "SAHAYAK_API_URL": "https://sahayak-mock-api.onrender.com/api",
        "SAHAYAK_ADMIN_USER": "frontend",
        "SAHAYAK_ADMIN_PASS": "Best@?vDo"
      }
    }
  }
}
```

### Option B: Claude Desktop
Add to your `claude_desktop_config.json`:
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "sahayak": {
      "command": "node",
      "args": ["C:/Users/<Username>/Desktop/Sahayak-Mock-API/mcp-server/dist/index.js"],
      "env": {
        "SAHAYAK_API_URL": "https://sahayak-mock-api.onrender.com/api",
        "SAHAYAK_ADMIN_USER": "frontend",
        "SAHAYAK_ADMIN_PASS": "Best@?vDo"
      }
    }
  }
}
```

### Option C: VS Code / Antigravity / Cline
The `.vscode/mcp.json` is configured in the root:
```json
{
  "mcpServers": {
    "sahayak": {
      "command": "node",
      "args": ["${workspaceFolder}/mcp-server/dist/index.js"],
      "env": {
        "SAHAYAK_API_URL": "https://sahayak-mock-api.onrender.com/api",
        "SAHAYAK_ADMIN_USER": "frontend",
        "SAHAYAK_ADMIN_PASS": "Best@?vDo"
      }
    }
  }
}
```

---

## 🛠️ Available MCP Tools

| Tool | Purpose |
|---|---|
| `sahayak_scaffold_feature` | **Crown Jewel**: Scaffolds all mock endpoints (GET/POST/PUT/DELETE, faker templates, error cases, schemas) for an entire feature in one call. |
| `sahayak_list_environments` | Lists all environments, ports, prefixes, and route counts. |
| `sahayak_get_environment` | Gets full details and routes of a specific mock environment. |
| `sahayak_create_environment` | Creates a new environment in Sahayak. |
| `sahayak_add_route` | Adds or updates an individual mock route. |
| `sahayak_add_response_variation` | Adds conditional response variations (e.g. error branch triggered by query or header). |
| `sahayak_export_mockoon` | Exports any environment to a 100% Mockoon Desktop compatible `.json` file. |
| `sahayak_import_mockoon` | Imports an existing Mockoon `.json` file into Sahayak. |
| `sahayak_test_mock_endpoint` | Makes a real HTTP request to test a mock route and returns status, latency, headers, and body. |

---

## 💡 Example AI Prompts to Try

Give these prompts to Cursor, Claude, or Antigravity:

- **E-Commerce Orders**:
  > *"I am building an Order Management feature with GET `/api/orders`, GET `/api/orders/:id`, POST `/api/orders`, and POST `/api/orders/:id/cancel`. Use the Sahayak MCP server to scaffold all endpoints with realistic Faker mock data and error handling."*

- **Authentication Flow**:
  > *"Scaffold mock endpoints for user login, registration, password reset, and token refresh. Include 400 validation error variations and 401 Unauthorized responses."*

- **Testing Mocks**:
  > *"Test the mock endpoint `http://localhost:3005/api/v1/users/me` and verify the latency and response payload."*

---

## 🖥️ Using with Mockoon Desktop App

Every scaffolded feature automatically writes a file like `./mockoon-<feature-name>.json`.

1. Open **Mockoon Desktop** (download from [mockoon.com](https://mockoon.com)).
2. Click **Open environment** (or press `Ctrl+O` / `Cmd+O`).
3. Select the generated `mockoon-<feature-name>.json` file.
4. Click the green **Play** button in Mockoon to run the mock server locally on the configured port!
