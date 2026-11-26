"use strict";

const { spawn } = require("child_process");
const path = require("path");
const http = require("http");
const fs = require("fs");

const jaegerExe = path.resolve(
  __dirname,
  "../.bin/jaeger/jaeger-1.64.0-windows-amd64/jaeger-all-in-one.exe"
);

if (!fs.existsSync(jaegerExe)) {
  console.error("Jaeger binary not found at:", jaegerExe);
  console.error("Please ensure the binary exists or use docker compose up -d.");
  process.exit(1);
}

// Check if port 16686 is already in use
const req = http.get("http://localhost:16686", (res) => {
  if (res.statusCode === 200) {
    console.log("\n=======================================================");
    console.log("  Jaeger UI is ALREADY RUNNING at http://localhost:16686");
    console.log("  OTLP Traces endpoint:  http://localhost:4318/v1/traces");
    console.log("=======================================================\n");
    process.exit(0);
  }
});

req.on("error", () => {
  console.log("\n=======================================================");
  console.log("  Starting Jaeger Observability Server...");
  console.log("  Web UI:         http://localhost:16686");
  console.log("  OTLP Receiver:  http://localhost:4318/v1/traces");
  console.log("  Press Ctrl+C to stop.");
  console.log("=======================================================\n");

  const child = spawn(jaegerExe, ["--collector.otlp.enabled=true"], {
    stdio: "inherit",
    windowsHide: false,
  });

  child.on("error", (err) => {
    console.error("Failed to start Jaeger:", err.message);
    process.exit(1);
  });

  process.on("SIGINT", () => {
    child.kill("SIGINT");
    process.exit(0);
  });

  process.on("SIGTERM", () => {
    child.kill("SIGTERM");
    process.exit(0);
  });
});
