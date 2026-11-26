import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9222;

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false },
  { name: "tablet", width: 1024, height: 768, deviceScaleFactor: 1, isMobile: false },
  { name: "mobile", width: 390, height: 844, deviceScaleFactor: 2, isMobile: true },
];

const SESSIONS = {
  arjun: "APP-001",
  neha: "STF-OFF-001",
  ananya: "STF-PRC-001",
};

const TARGET_SCREENS = [
  { id: "01-login", path: "/login", auth: null },
  { id: "02-register", path: "/register", auth: null },
  { id: "03-applicant-dashboard", path: "/app", auth: SESSIONS.arjun },
  { id: "04-applicant-my-applications", path: "/app/applications", auth: SESSIONS.arjun },
  { id: "05-applicant-new-application", path: "/app/applications/new", auth: SESSIONS.arjun },
  { id: "06-applicant-tracker", path: "/app/applications/HVA-001", auth: SESSIONS.arjun },
  { id: "07-applicant-details", path: "/app/applications/HVA-001/details", auth: SESSIONS.arjun },
  { id: "08-applicant-document-centre", path: "/app/documents", auth: SESSIONS.arjun },
  { id: "09-applicant-notifications", path: "/app/notifications", auth: SESSIONS.arjun },
  { id: "10-officer-dashboard", path: "/officer", auth: SESSIONS.neha },
  { id: "11-officer-exception-review", path: "/officer/exceptions", auth: SESSIONS.neha },
  { id: "12-officer-application-detail", path: "/officer/applications/HVA-006", auth: SESSIONS.neha },
  { id: "13-processor-worklist", path: "/processor", auth: SESSIONS.ananya },
  { id: "14-processor-application-detail", path: "/processor/applications/HVA-001", auth: SESSIONS.ananya },
];

const OUTPUT_DIRS = [
  "c:\\Users\\GouthamEppili\\OneDrive - The Ksquare Group\\Desktop\\KSG-2\\CapStone\\docs\\PHASE_7_SCREENSHOTS",
  "c:\\Users\\GouthamEppili\\OneDrive - The Ksquare Group\\Desktop\\KSG-2\\CapStone\\haven-mortgage-capstone\\docs\\PHASE_7_SCREENSHOTS",
];

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function main() {
  console.log("Starting Edge headless browser with remote debugging...");
  const edgeProcess = spawn(
    EDGE_PATH,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--user-data-dir=" + path.join(process.env.TEMP, "edge_cdp_profile_" + Date.now()),
    ],
    { stdio: "ignore" }
  );

  await sleep(1500);

  try {
    const versionRes = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    const versionData = await versionRes.json();
    console.log("Connected to browser:", versionData.Browser);

    const client = new CDPClient(versionData.webSocketDebuggerUrl);
    await client.connect();

    // Create target page
    const { targetId } = await client.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await client.send("Target.attachToTarget", { targetId, flatten: true });

    // Helper to send to page session
    let pageNextId = 1;
    const pagePending = new Map();

    client.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.sessionId === sessionId && msg.id && pagePending.has(msg.id)) {
        const { resolve, reject } = pagePending.get(msg.id);
        pagePending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });

    function pageSend(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = pageNextId++;
        pagePending.set(id, { resolve, reject });
        client.ws.send(JSON.stringify({ id, sessionId, method, params }));
      });
    }

    await pageSend("Page.enable");
    await pageSend("Runtime.enable");

    const baseUrl = "http://localhost:5173";

    for (const screen of TARGET_SCREENS) {
      console.log(`\nCapturing screen: ${screen.id} (${screen.path})...`);

      // Set preload script for session before any navigation
      const preloadScript = screen.auth
        ? `try { window.sessionStorage.setItem("haven.mockSession", ${JSON.stringify(screen.auth)}); } catch (e) {}`
        : `try { window.sessionStorage.removeItem("haven.mockSession"); } catch (e) {}`;

      const { identifier } = await pageSend("Page.addScriptToEvaluateOnNewDocument", {
        source: preloadScript,
      });

      for (const vp of VIEWPORTS) {
        // Set viewport
        await pageSend("Emulation.setDeviceMetricsOverride", {
          width: vp.width,
          height: vp.height,
          deviceScaleFactor: vp.deviceScaleFactor,
          mobile: vp.isMobile,
        });

        // Navigate to target route
        await pageSend("Page.navigate", { url: `${baseUrl}${screen.path}` });
        // Allow React, simulated mock API latency, and layout to settle
        await sleep(1500);

        // Capture screenshot
        const captureResult = await pageSend("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: false,
        });

        const buffer = Buffer.from(captureResult.data, "base64");
        const filename = `${screen.id}-${vp.name}.png`;

        for (const outDir of OUTPUT_DIRS) {
          fs.mkdirSync(outDir, { recursive: true });
          fs.writeFileSync(path.join(outDir, filename), buffer);
        }

        console.log(`  ✓ Saved ${filename} (${buffer.length} bytes)`);
      }

      await pageSend("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    }

    await pageSend("Target.closeTarget", { targetId });
    client.close();
    console.log("\nAll screenshots captured successfully!");
  } finally {
    edgeProcess.kill();
  }
}

main().catch((err) => {
  console.error("Error capturing screenshots:", err);
  process.exit(1);
});
