// send-school-invitation — the MVP's single Edge Function.
// Contract: docs/03-backend/EDGE_FUNCTIONS.md
// Exists to hold the service-role key server-side and send the invitation
// email. Verification is fail-closed, in the documented order.
//
// Delivery (AD-23): one path — the Resend HTTP protocol. RESEND_API_URL can
// override the endpoint for local development (scripts/resend-mock.mjs →
// Mailpit); production has no override in the vault and always uses
// https://api.resend.com.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function callerSub(req: Request): string | null {
  // verify_jwt = true at the platform level rejects unauthenticated calls;
  // here we only extract the caller's sub to identify the Principal.
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string
  );
}

// --- email composition (shared by both senders) ------------------------------

interface ComposedMail {
  from: string;
  to: string;
  subject: string;
  html: string;
}

function composeInvitationMail(args: {
  from: string;
  to: string;
  schoolName: string;
  acceptUrl: string;
}): ComposedMail {
  const html = [
    `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto">`,
    `<h2>You're invited to join ${escapeHtml(args.schoolName)} on ClassPulse</h2>`,
    `<p>A Principal has invited you as a Teacher. Click the button below to accept.</p>`,
    `<p><a href="${args.acceptUrl}" style="display:inline-block;background:#16a34a;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600">Accept invitation</a></p>`,
    `<p style="color:#6b7280;font-size:13px">This link is single-use and expires in 7 days.</p>`,
    `</div>`,
  ].join("");
  return {
    from: args.from,
    to: args.to,
    subject: `You're invited to join ${args.schoolName} on ClassPulse`,
    html,
  };
}

// --- Resend protocol (production AD-09; local mock AD-23) ---------------------

async function sendViaResend(apiKey: string, mail: ComposedMail): Promise<boolean> {
  const endpoint = Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: mail.from, to: [mail.to], subject: mail.subject, html: mail.html }),
  });
  return res.ok;
}

// --- handler -------------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse(405, { error: "method_not_allowed" });
  }

  // 1. body shape
  let body: { invitationId?: unknown; token?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: "invalid_input" });
  }
  const invitationId = typeof body.invitationId === "string" ? body.invitationId : "";
  const token = typeof body.token === "string" ? body.token : "";
  if (!UUID_RE.test(invitationId) || token.length === 0 || token.length > 128) {
    return jsonResponse(400, { error: "invalid_input" });
  }

  // 2. caller identity
  const sub = callerSub(req);
  if (!sub) {
    return jsonResponse(401, { error: "unauthorized" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(500, { error: "misconfigured" });
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 3. service-role read of the invitation row
  const { data: invitation, error: invError } = await admin
    .from("school_invitations")
    .select("id, school_id, email, token_hash, status, expires_at, school:schools(name)")
    .eq("id", invitationId)
    .maybeSingle();
  if (invError || !invitation) {
    return jsonResponse(404, { error: "invitation_not_found" });
  }

  // 4. recompute sha256(token); must equal stored hash — stops any
  //    authenticated user from spam-triggering emails for others' invitations
  const computedHash = await sha256Hex(token);
  if (computedHash !== invitation.token_hash) {
    return jsonResponse(403, { error: "token_mismatch" });
  }

  // 5. caller is Principal of the invitation's school
  const { data: membership } = await admin
    .from("school_memberships")
    .select("id")
    .eq("school_id", invitation.school_id)
    .eq("profile_id", sub)
    .eq("role", "principal")
    .maybeSingle();
  if (!membership) {
    return jsonResponse(403, { error: "forbidden" });
  }

  // 6. pending and unexpired
  const expiresAt = new Date(invitation.expires_at);
  if (invitation.status !== "pending" || expiresAt.getTime() <= Date.now()) {
    return jsonResponse(409, { error: "invitation_not_sendable" });
  }

  // compose + deliver (AD-09/AD-23: single Resend-protocol path)
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) {
    return jsonResponse(500, { error: "email_failed" });
  }
  const appUrl = (Deno.env.get("APP_URL") ?? "http://localhost:3000").replace(/\/$/, "");
  const from = Deno.env.get("INVITATION_FROM_EMAIL") ?? "ClassPulse <onboarding@resend.dev>";

  const schoolName = (invitation.school as { name?: string } | null)?.name ?? "your school";
  const acceptUrl = `${appUrl}/invite?token=${encodeURIComponent(token)}`;
  const mail = composeInvitationMail({ from, to: invitation.email, schoolName, acceptUrl });

  const sent = await sendViaResend(resendKey, mail);
  if (!sent) {
    // invitation unchanged, still pending — Principal can retry (BACKEND_DESIGN)
    return jsonResponse(502, { error: "email_failed" });
  }

  // stamp email_sent_at (idempotent-safe: overwritten on resend, nothing else)
  await admin
    .from("school_invitations")
    .update({ email_sent_at: new Date().toISOString() })
    .eq("id", invitationId);

  return jsonResponse(200, { sent: true });
});
