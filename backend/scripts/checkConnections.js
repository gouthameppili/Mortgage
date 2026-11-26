"use strict";

// Phase 1 service connectivity check: backend -> AI service -> Ollama.
const env = require("../src/config/env");

async function check(name, url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    const body = await res.json().catch(() => ({}));
    console.log(`[OK]   ${name} -> ${url} (HTTP ${res.status})`);
    return body;
  } catch (err) {
    console.error(`[FAIL] ${name} -> ${url} (${err.message})`);
    return null;
  }
}

(async () => {
  const ai = await check("ai-service", `${env.AI_SERVICE_URL}/health`);
  const ollama = await check("ollama", `${env.OLLAMA_BASE_URL}/api/tags`);
  if (ai && ai.checks) {
    console.log(`       ai-service checks: ${JSON.stringify(ai.checks)}`);
  }
  if (ollama) {
    const models = (ollama.models || []).map((m) => m.name).join(", ");
    console.log(`       ollama models: ${models || "none"}`);
  }
  process.exit(ai && ollama ? 0 : 1);
})();
