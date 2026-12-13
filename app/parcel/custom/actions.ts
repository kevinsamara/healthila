"use server";

import { parsePhoneNumberFromString } from "libphonenumber-js";
import { after } from "next/server";
import { z } from "zod";
import { sendToStaffGroup } from "@/lib/notify";
import { rupiah } from "@/lib/format";
import { sessionToken } from "@/lib/session";
import { webRpc, WebRpcError } from "@/lib/web-rpc";

/**
 * Saves a parcel consultation to the CRM (web_parcel_request, healthila-crm
 * migration 0101) and posts it to the same staff WhatsApp group as new web
 * orders. It is a lead: no prices, staff follow up on WhatsApp.
 *
 * Recipient (nama / no HP / alamat penerima) is optional. web_parcel_requests has
 * no recipient columns yet, so it is saved at the top of `notes` (the RPC keeps
 * 500 chars) and shown on its own lines in the staff notification.
 */

const Input = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(120),
  phone: z.string().trim().min(1, "Nomor WhatsApp wajib diisi"),
  shape: z.string().min(1).max(40),
  occasion: z.string().max(60).nullable(),
  budget: z.number().int().min(100_000).max(100_000_000).nullable(),
  fruits: z.array(z.string().min(1).max(80)).min(1, "Pilih minimal satu buah").max(40),
  ribbon: z.string().max(40).nullable(),
  cardStyle: z.string().max(40),
  addons: z.number().int().min(0).max(1_000_000),
  minPrice: z.number().int().min(0).max(100_000_000),
  cardTo: z.string().max(120),
  cardFrom: z.string().max(120),
  cardMessage: z.string().max(300),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  notes: z.string().max(500),
  recipientName: z.string().trim().max(120).default(""),
  recipientPhone: z.string().trim().max(30).default(""),
  recipientAddress: z.string().trim().max(250).default(""),
});

export type ParcelRequestInput = z.input<typeof Input>;
type ParcelRequest = z.output<typeof Input>;

const NOTES_MAX = 500;

/** "Penerima: …" line for the CRM notes, or null when nothing was filled in. */
function recipientLine(d: { recipientName: string; recipientPhone: string; recipientAddress: string }): string | null {
  const parts = [d.recipientName, d.recipientPhone, d.recipientAddress].map((x) => x.trim()).filter(Boolean);
  return parts.length ? `Penerima: ${parts.join(" · ")}` : null;
}

/** Recipient first so it survives the RPC's 500-char cut; the buyer's own notes after it. */
function composeNotes(d: ParcelRequest): string {
  const line = recipientLine(d);
  if (!line) return d.notes;
  const rest = d.notes.trim();
  return (rest ? `${line}\n${rest}` : line).slice(0, NOTES_MAX);
}

export async function submitParcelRequest(
  raw: ParcelRequestInput,
): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Data belum lengkap" };
  const d = parsed.data;
  const phone = parsePhoneNumberFromString(d.phone, "ID");
  if (!phone || !phone.isValid()) return { ok: false, error: "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890" };
  if (d.recipientPhone) {
    const rp = parsePhoneNumberFromString(d.recipientPhone, "ID");
    if (!rp || !rp.isValid()) return { ok: false, error: "No. HP penerima tidak valid. Contoh: 0812 3456 7890" };
    d.recipientPhone = rp.formatInternational();
  }

  try {
    const res = await webRpc<{ code: string; customer: boolean; verified: boolean; phone: string }>("web_parcel_request", {
      p_session_token: await sessionToken(),
      p: {
        phone_e164: phone.number,
        name: d.name,
        shape: d.shape,
        occasion: d.occasion,
        budget_idr: d.budget,
        fruits: d.fruits,
        ribbon: d.ribbon,
        card_style: d.cardStyle,
        addons_idr: d.addons,
        min_price_idr: d.minPrice,
        card_to: d.cardTo,
        card_from: d.cardFrom,
        card_message: d.cardMessage,
        needed_date: d.date,
        notes: composeNotes(d),
      },
    });
    after(() => notifyStaff(res, d));
    return { ok: true, code: res.code };
  } catch (e) {
    return { ok: false, error: e instanceof WebRpcError && e.friendly ? e.message : "Gagal menyimpan konsultasi. Silakan coba lagi." };
  }
}

async function notifyStaff(res: { code: string; customer: boolean; verified: boolean; phone: string }, d: ParcelRequest) {
  const target = process.env.SORTIR_GROUP_ID;
  if (!target) return;
  const date = d.date
    ? new Date(d.date + "T00:00").toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })
    : "-";
  const msg = [
    "🧺 *KONSULTASI PARCEL BARU* (dari website)",
    "_Belum order — admin hubungi untuk rekomendasi & harga_",
    "",
    `*${res.code}*`,
    `${res.customer ? "🔁 Customer LAMA" : "🆕 Belum terdaftar"}${res.verified ? " · ✅ nomor terverifikasi" : ""}`,
    "",
    `👤 ${d.name}`,
    `📱 ${res.phone}`,
    `🧺 ${d.shape} · 🎉 ${d.occasion ?? "-"}`,
    `💰 Budget ${d.budget ? rupiah(d.budget) : "-"}`,
    `🍇 ${d.fruits.join(", ")}`,
    `🎀 Pita: ${d.ribbon ?? "-"} · 💌 ${d.cardStyle}`,
    d.addons ? `➕ Add-on: ${rupiah(d.addons)} · estimasi mulai ${rupiah(d.minPrice)}` : `Estimasi mulai ${rupiah(d.minPrice)}`,
    `📅 Dibutuhkan: ${date}`,
    d.cardMessage.trim() ? `💌 "${d.cardMessage.trim()}"${d.cardTo ? ` — untuk ${d.cardTo}` : ""}${d.cardFrom ? `, dari ${d.cardFrom}` : ""}` : null,
    d.recipientName || d.recipientPhone || d.recipientAddress ? "" : null,
    d.recipientName || d.recipientPhone || d.recipientAddress ? "🎁 *Penerima*" : null,
    d.recipientName ? `👤 ${d.recipientName}` : null,
    d.recipientPhone ? `📱 ${d.recipientPhone}` : null,
    d.recipientAddress ? `📍 ${d.recipientAddress}` : null,
    d.notes.trim() ? `📝 ${d.notes.trim()}` : null,
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
  const sent = await sendToStaffGroup(msg);
  if (!sent.ok) console.error("[notify] parcel request", res.code, sent.detail);
}
