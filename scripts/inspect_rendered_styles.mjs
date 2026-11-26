import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9225;

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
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
  const profileDir = path.join(process.env.TEMP, "edge_inspect_profile_" + Date.now());
  const edgeProcess = spawn(
    EDGE_PATH,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      "--no-first-run",
      "--no-default-browser-check",
      `--user-data-dir=${profileDir}`,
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

    const { targetId } = await client.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await client.send("Target.attachToTarget", { targetId, flatten: true });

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

    // Listen for console logs and errors
    client.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === "Runtime.consoleAPICalled") {
        console.log("[Browser Console]", msg.params.type, msg.params.args.map((a) => a.value || a.description).join(" "));
      }
      if (msg.method === "Runtime.exceptionThrown") {
        console.error("[Browser Exception]", msg.params.exceptionDetails);
      }
    });

    console.log("\n--- Testing Route 1: /login ---");
    await pageSend("Page.navigate", { url: "http://localhost:5173/login" });
    await sleep(2000);

    const evalLogin = await pageSend("Runtime.evaluate", {
      expression: `
        (() => {
          const bodyBg = window.getComputedStyle(document.body).backgroundColor;
          const bodyFont = window.getComputedStyle(document.body).fontFamily;
          const h1 = document.querySelector('h1');
          const h1Text = h1 ? h1.innerText : null;
          const submitBtn = document.querySelector('button[type="submit"]');
          const submitBg = submitBtn ? window.getComputedStyle(submitBtn).backgroundColor : null;
          const submitColor = submitBtn ? window.getComputedStyle(submitBtn).color : null;
          const sheets = Array.from(document.styleSheets).map(s => {
            try { return { href: s.href, rulesCount: s.cssRules.length }; } catch (e) { return { href: s.href, error: e.message }; }
          });
          return {
            url: window.location.href,
            title: document.title,
            bodyBg,
            bodyFont,
            h1Text,
            submitBg,
            submitColor,
            sheets
          };
        })()
      `,
      returnByValue: true,
    });
    console.log("Login Evaluation:", JSON.stringify(evalLogin.result?.value, null, 2));

    console.log("\n--- Testing Route 2: /app (Applicant Dashboard) ---");
    await pageSend("Runtime.evaluate", {
      expression: `window.sessionStorage.setItem("haven.mockSession", "APP-001");`,
    });
    await pageSend("Page.navigate", { url: "http://localhost:5173/app" });
    await sleep(2000);

    const evalApp = await pageSend("Runtime.evaluate", {
      expression: `
        (() => {
          const bodyBg = window.getComputedStyle(document.body).backgroundColor;
          const aside = document.querySelector('aside');
          const asideBg = aside ? window.getComputedStyle(aside).backgroundColor : null;
          const asideInner = aside ? aside.querySelector('div') : null;
          const asideInnerBg = asideInner ? window.getComputedStyle(asideInner).backgroundColor : null;
          const brandMark = document.querySelector('aside span');
          const brandMarkBg = brandMark ? window.getComputedStyle(brandMark).backgroundColor : null;
          const mainContent = document.querySelector('main');
          const card = document.querySelector('.bg-white, [class*="bg-"]');
          const cardBg = card ? window.getComputedStyle(card).backgroundColor : null;
          return {
            url: window.location.href,
            bodyBg,
            asideExists: !!aside,
            asideBg,
            asideInnerBg,
            brandMarkBg,
            cardBg,
            html: document.body.innerHTML.slice(0, 500)
          };
        })()
      `,
      returnByValue: true,
    });
    console.log("App Evaluation:", JSON.stringify(evalApp.result?.value, null, 2));

    await pageSend("Target.closeTarget", { targetId });
    client.close();
  } finally {
    edgeProcess.kill();
  }
}

main().catch(console.error);

