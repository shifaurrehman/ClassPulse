#!/usr/bin/env node
/**
 * Local Resend mock (AD-23) — accepts the Resend `POST /emails` request shape
 * and delivers into the local stack's Mailpit via SMTP. Zero dependencies.
 *
 *   RESEND_MOCK_PORT  (default 54326)
 *   MAILPIT_SMTP_HOST (default 127.0.0.1)
 *   MAILPIT_SMTP_PORT (default 54325)
 *
 * The Edge Function targets it via RESEND_API_URL (supabase/.env.local).
 * Production never runs this — the cloud vault points at real Resend.
 */
import http from "node:http";
import net from "node:net";

const PORT = Number(process.env.RESEND_MOCK_PORT ?? 54326);
const SMTP_HOST = process.env.MAILPIT_SMTP_HOST ?? "127.0.0.1";
const SMTP_PORT = Number(process.env.MAILPIT_SMTP_PORT ?? 54325);

// Structured log to stdout (console.log is blocked by the debug-guard hook).
const log = (...a) =>
  process.stdout.write(`[resend-mock ${new Date().toISOString()}] ${a.join(" ")}\n`);

function extractAddress(s) {
  const m = String(s).match(/<([^>]+)>/);
  return m ? m[1] : String(s).trim();
}

/** Minimal RFC 5321 client for a trusted local catcher (no AUTH/TLS). */
function smtpSend({ from, to, subject, html }) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(SMTP_PORT, SMTP_HOST);
    let buf = "";
    let step = "greeting";
    let payload = "";

    const fail = (err) => {
      socket.destroy();
      reject(err);
    };

    const command = (c) => socket.write(c + "\r\n");

    socket.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      let idx;
      while ((idx = buf.indexOf("\r\n")) >= 0) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        // Last line of a multi-line reply has a space as the 4th char.
        if (line.length >= 4 && line[3] === "-") continue;
        handle(line);
      }
    });
    socket.on("error", fail);
    socket.on("close", () => step !== "done" && fail(new Error("smtp: closed early")));

    function handle(line) {
      if (!/^[23]\d\d/.test(line)) {
        return fail(new Error(`smtp ${step}: ${line}`));
      }
      switch (step) {
        case "greeting":
          step = "ehlo";
          command("EHLO resend-mock.local");
          break;
        case "ehlo":
          step = "mail";
          command(`MAIL FROM:<${extractAddress(from)}>`);
          break;
        case "mail":
          step = "rcpt";
          command(`RCPT TO:<${extractAddress(to)}>`);
          break;
        case "rcpt":
          step = "data";
          command("DATA");
          break;
        case "data": {
          // Dot-stuffing per RFC 5321 §4.5.2.
          payload = [
            `From: ${from}`,
            `To: ${to}`,
            `Subject: ${subject}`,
            `MIME-Version: 1.0`,
            `Content-Type: text/html; charset=utf-8`,
            ``,
            html,
          ].join("\r\n").replace(/(^|\r\n)\./g, "$1..");
          step = "body";
          socket.write(payload + "\r\n.\r\n");
          break;
        }
        case "body":
          step = "done";
          command("QUIT");
          socket.end();
          resolve();
          break;
        default:
          break;
      }
    }
  });
}

const server = http.createServer(async (req, res) => {
  const json = (status, body) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };

  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let raw = "";
  for await (const chunk of req) raw += chunk;

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { name: "validation_error", message: "invalid JSON" });
  }

  // Mirror Resend's validation shape loosely: from/to/subject/html required.
  const to = Array.isArray(body.to) ? body.to[0] : body.to;
  if (!body.from || !to || !body.subject || !body.html) {
    return json(422, { name: "validation_error", message: "from, to, subject, html are required" });
  }

  try {
    await smtpSend({ from: body.from, to, subject: body.subject, html: body.html });
    log("delivered →", to);
    // Resend responds 200 with an id.
    return json(200, { id: `mock-${Date.now()}` });
  } catch (err) {
    log("delivery failed:", err.message);
    return json(502, { name: "api_error", message: "mock smtp delivery failed" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  log(`listening on http://127.0.0.1:${PORT} (POST /emails) → ${SMTP_HOST}:${SMTP_PORT}`);
});
