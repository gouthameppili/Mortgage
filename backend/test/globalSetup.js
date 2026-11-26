import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

// Runs once before all workers: applies migrations to the dedicated test DB.
const backendDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export default function globalSetup() {
  execSync("npx prisma migrate deploy", {
    cwd: backendDir,
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "inherit",
  });
}
