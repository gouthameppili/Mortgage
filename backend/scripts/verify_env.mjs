// Phase 1 Node backend environment verification (infrastructure only).
// Run from the backend directory:  node scripts/verify_env.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require_ = createRequire(import.meta.url);
const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? " - " + detail : ""}`);
}

// 1. Express app boots and serves /api/health (contract: basic liveness)
try {
  const { buildApp } = require_(path.join(backendDir, "src", "app.js"));
  const env = require_(path.join(backendDir, "src", "config", "env.js"));
  const app = buildApp();
  await new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", async () => {
      const port = server.address().port;
      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/health`);
        const body = await res.json();
        record(
          "express boot + /api/health",
          res.status === 200 && body.status === "ok" && !!body.timestamp,
          `port=${env.PORT} status=${res.status}`
        );
      } catch (e) {
        record("express boot + /api/health", false, e.message);
      } finally {
        server.close();
        resolve();
      }
    });
  });
} catch (e) {
  record("express boot + /api/health", false, e.message);
}

// 2. Prisma SQLite write/read/delete (User entity from the approved ERD)
try {
  const { PrismaClient } = require_("@prisma/client");
  const prisma = new PrismaClient();
  const created = await prisma.user.create({
    data: { name: "Verify User", email: `verify-${Date.now()}@test.example`, passwordHash: "$2b$10$verifyonly", role: "APPLICANT" },
  });
  const read = await prisma.user.findUnique({ where: { id: created.id } });
  const del = await prisma.user.delete({ where: { id: created.id } });
  record("prisma sqlite write/read/delete", !!read && !!del && read.id === created.id, `id=${created.id}`);
  await prisma.$disconnect();
} catch (e) {
  record("prisma sqlite write/read/delete", false, e.message);
}

// 3. JWT sign/verify
try {
  const jwt = require_("jsonwebtoken");
  const token = jwt.sign({ sub: "verify-user", role: "APPLICANT" }, "phase1-verify-secret", {
    expiresIn: "1m",
  });
  const decoded = jwt.verify(token, "phase1-verify-secret");
  record("jwt sign/verify", decoded.sub === "verify-user");
} catch (e) {
  record("jwt sign/verify", false, e.message);
}

// 4. bcrypt hash/compare
try {
  const bcrypt = require_("bcrypt");
  const hash = await bcrypt.hash("synthetic-pass-1", 10);
  record("bcrypt hash/compare", await bcrypt.compare("synthetic-pass-1", hash));
} catch (e) {
  record("bcrypt hash/compare", false, e.message);
}

// 5. zod validation
try {
  const { z } = require_("zod");
  const schema = z.object({ amount: z.number().int().positive() });
  record("zod parse", schema.safeParse({ amount: 1 }).success && !schema.safeParse({ amount: -1 }).success);
} catch (e) {
  record("zod parse", false, e.message);
}

// 6. multer + pino loadable
try {
  const multer = require_("multer");
  const pino = require_("pino");
  record("multer + pino loadable", typeof multer === "function" && typeof pino === "function");
} catch (e) {
  record("multer + pino loadable", false, e.message);
}

const failed = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
