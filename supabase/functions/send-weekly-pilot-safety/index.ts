// supabase/functions/send-weekly-pilot-safety/index.ts
//
// Weekly SMS automation for Pilot Safety Training.
//
// Runs hourly via pg_cron. Idempotent: queries by next_sms_due_at <= NOW(),
// so re-runs within the same hour are safe — anything already-updated falls
// out of the result set.
//
// For every Pilot enrollment that's due, it:
//   1. Looks up the Week N+1 HeyGen video for that worker's language.
//   2. Builds the deep-link to https://pilotsafety.training/watch?...
//   3. Sends the SMS via GHL Conversations API (Safety Series number, A2P verified).
//   4. On success: bumps current_week, sets last_sms_sent_at = NOW(),
//      sets next_sms_due_at = NOW() + 7 days.
//   5. On failure: leaves the row alone — next hour's run retries.
//
// Returns: { sent: N, failed: M, errors: [...] }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PILOT_PROJECT_ID = "d941a7bf-dd9a-4896-976d-47f8ab477528";
const GHL_API_BASE = "https://services.leadconnectorhq.com";
const GHL_SAFETY_FROM_NUMBER = "+18654320930"; // Safety Series — A2P verified

interface Enrollment {
  id: string;
  name: string;
  phone: string;
  language: string;
  current_week: number;
  next_sms_due_at: string | null;
}

interface SmsResult {
  id: string;
  phone: string;
  week: number;
  status: "sent" | "failed" | "error" | "skipped";
  reason?: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function buildWatchUrl(
  base: string,
  week: number,
  lang: string,
  name: string,
  phone: string,
): string {
  return (
    `${base}/watch?week=W${pad2(week)}` +
    `&lang=${encodeURIComponent(lang)}` +
    `&name=${encodeURIComponent(name)}` +
    `&phone=${encodeURIComponent(phone)}`
  );
}

function buildMessage(
  firstName: string,
  week: number,
  lang: string,
  link: string,
  maxWeek: number,
): string {
  if (week > maxWeek) {
    // Completion message
    return lang === "es"
      ? `¡Felicitaciones ${firstName}! Has completado el programa de seguridad Pilot Flying J. ¡Excelente trabajo!`
      : `Congratulations ${firstName}! You have completed the Pilot Flying J Safety Training Program. Great work!`;
  }
  return lang === "es"
    ? `Hola ${firstName}, tu video Semana ${week} está listo: ${link} Responde STOP para cancelar.`
    : `Hi ${firstName}, your Week ${week} safety video is ready: ${link} Reply STOP to unsubscribe.`;
}

async function findOrCreateGhlContact(
  pitKey: string,
  locationId: string,
  name: string,
  phone: string,
): Promise<string | null> {
  const headers = {
    Authorization: `Bearer ${pitKey}`,
    "Content-Type": "application/json",
    Version: "2021-07-28",
  };

  // Search first
  const q = phone.replace(/\D/g, "");
  const searchRes = await fetch(
    `${GHL_API_BASE}/contacts/?locationId=${locationId}&query=${encodeURIComponent(q)}`,
    { headers },
  );
  if (searchRes.ok) {
    const searchData = await searchRes.json();
    if (searchData?.contacts?.[0]?.id) return searchData.contacts[0].id;
  } else {
    console.error("GHL search failed:", searchRes.status, await searchRes.text());
  }

  // Create if not found
  const createRes = await fetch(`${GHL_API_BASE}/contacts/`, {
    method: "POST",
    headers,
    body: JSON.stringify({ locationId, phone, name }),
  });
  const createData = await createRes.json();

  if (createRes.ok && createData?.contact?.id) return createData.contact.id;
  // GHL returns 400 with meta.contactId when the phone already exists under a different record
  if (createData?.meta?.contactId) return createData.meta.contactId;

  console.error("GHL contact create failed:", createRes.status, JSON.stringify(createData));
  return null;
}

async function sendGhlSms(
  pitKey: string,
  contactId: string,
  toPhone: string,
  message: string,
): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch(`${GHL_API_BASE}/conversations/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${pitKey}`,
      Version: "2021-07-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "SMS",
      contactId,
      fromNumber: GHL_SAFETY_FROM_NUMBER,
      toNumber: toPhone,
      message,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: `${res.status}: ${errText}` };
  }
  return { ok: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type",
      },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const pitKey = Deno.env.get("GHL_PIT") ?? "";
    const locationId = Deno.env.get("GHL_LOCATION_ID") ?? "";
    const appBaseUrl =
      Deno.env.get("APP_BASE_URL") ?? "https://pilotsafety.training";
    const maxWeek = parseInt(Deno.env.get("MAX_WEEK") ?? "26", 10);

    if (!supabaseUrl || !serviceKey) {
      throw new Error("Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY");
    }
    if (!pitKey || !locationId) {
      throw new Error("Missing GHL_PIT / GHL_LOCATION_ID");
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const nowIso = new Date().toISOString();

    // 1. Pull every Pilot enrollment due for an SMS.
    const { data: enrollments, error } = await supabase
      .from("worker_enrollments")
      .select("id, name, phone, language, current_week, next_sms_due_at")
      .eq("project_id", PILOT_PROJECT_ID)
      .not("next_sms_due_at", "is", null)
      .lte("next_sms_due_at", nowIso)
      .lt("current_week", maxWeek);

    if (error) {
      throw new Error(`Failed to fetch enrollments: ${error.message}`);
    }

    if (!enrollments || enrollments.length === 0) {
      return new Response(
        JSON.stringify({ sent: 0, failed: 0, results: [], message: "No enrollments due" }),
        { headers: { "Content-Type": "application/json" } },
      );
    }

    const results: SmsResult[] = [];
    let sent = 0;
    let failed = 0;

    for (const e of enrollments as Enrollment[]) {
      const nextWeek = (e.current_week ?? 0) + 1;
      const lang = e.language === "es" ? "es" : "en";
      const firstName = (e.name ?? "").split(" ")[0] || "there";

      try {
        // 2. Verify a video exists for that (lang, week).
        const { data: video, error: vErr } = await supabase
          .from("heygen_videos")
          .select("week_number, language, youtube_video_id")
          .eq("language", lang)
          .eq("week_number", nextWeek)
          .maybeSingle();

        if (vErr) {
          failed++;
          results.push({
            id: e.id,
            phone: e.phone,
            week: nextWeek,
            status: "error",
            reason: `heygen lookup failed: ${vErr.message}`,
          });
          continue;
        }
        if (!video) {
          failed++;
          results.push({
            id: e.id,
            phone: e.phone,
            week: nextWeek,
            status: "skipped",
            reason: `no heygen video for ${lang} W${pad2(nextWeek)}`,
          });
          continue;
        }

        // 3. Build link + message.
        const link = buildWatchUrl(appBaseUrl, nextWeek, lang, e.name, e.phone);
        const message = buildMessage(firstName, nextWeek, lang, link, maxWeek);

        // 4. Find or create GHL contact.
        const contactId = await findOrCreateGhlContact(pitKey, locationId, e.name, e.phone);
        if (!contactId) {
          failed++;
          results.push({
            id: e.id,
            phone: e.phone,
            week: nextWeek,
            status: "failed",
            reason: "GHL contact could not be found or created",
          });
          continue;
        }

        // 5. Send SMS.
        const smsRes = await sendGhlSms(pitKey, contactId, e.phone, message);
        if (!smsRes.ok) {
          failed++;
          results.push({
            id: e.id,
            phone: e.phone,
            week: nextWeek,
            status: "failed",
            reason: smsRes.error ?? "SMS send failed",
          });
          continue;
        }

        // 6. Mark this enrollment as advanced.
        const next = new Date();
        next.setDate(next.getDate() + 7);
        const { error: updErr } = await supabase
          .from("worker_enrollments")
          .update({
            current_week: nextWeek,
            last_sms_sent_at: nowIso,
            next_sms_due_at: next.toISOString(),
          })
          .eq("id", e.id);

        if (updErr) {
          // SMS was sent but DB update failed — this will double-send next hour.
          // Log loudly so a human can fix the row by hand.
          console.error(
            `CRITICAL: SMS sent to ${e.phone} W${nextWeek} but DB update FAILED: ${updErr.message}`,
          );
          failed++;
          results.push({
            id: e.id,
            phone: e.phone,
            week: nextWeek,
            status: "error",
            reason: `sent but update failed: ${updErr.message}`,
          });
          continue;
        }

        sent++;
        results.push({ id: e.id, phone: e.phone, week: nextWeek, status: "sent" });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error("Per-enrollment error:", msg);
        failed++;
        results.push({
          id: e.id,
          phone: e.phone,
          week: nextWeek,
          status: "error",
          reason: msg,
        });
      }
    }

    return new Response(JSON.stringify({ sent, failed, results }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Function fatal error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
