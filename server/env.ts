import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Repo root = one level above /server. Works no matter where the process was started
// (Claude Code may launch the MCP server from another cwd).
export const ROOT = resolve(import.meta.dirname, "..");

const envFile = resolve(ROOT, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);
