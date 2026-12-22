import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";

// Vercel empacota cada rota em api/ isoladamente e não traça imports fora desta
// pasta (o import de ../constants partiu a função em produção com
// ERR_MODULE_NOT_FOUND). Por isso o valor vem hardcoded — tem de ficar igual a
// OWN_LOCATION_ID em constants.ts.
const OWN_LOCATION_ID = "own_location";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = "LisbonBBQ <noreply@lisbonbbq.pt>";
const NOTIFY_EMAIL = "pitmasters@lisbonbbq.pt";

function formatDate(iso: string | undefined, lang: "pt" | "en" = "pt") {
  if (!iso) return "—";
  // O servidor corre em UTC; sem timeZone explícita, datas guardadas como
  // meia-noite de Lisboa (23:00Z no verão) apareceriam como o dia anterior.
  return new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "pt-PT", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
    timeZone: "Europe/Lisbon"
  });
}

function escapeHtml(text: string | undefined) {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function traditionLabel(t: string, lang: "pt" | "en" = "pt") {
  const pt: Record<string, string> = { brazilian: "Churrasco Brasileiro 🇧🇷", portuguese: "Churrasco Português 🇵🇹", argentinian: "Asado Argentino 🇦🇷" };
  const en: Record<string, string> = { brazilian: "Brazilian Barbecue 🇧🇷", portuguese: "Portuguese Barbecue 🇵🇹", argentinian: "Argentinian Asado 🇦🇷" };
  return (lang === "en" ? en : pt)[t] || t;
}

function internalEmail(lead: any, opts: { incomplete?: boolean } = {}) {
  const b = lead.booking || {};
  const c = lead.client || {};
  const isCorporate = lead.source === "corporate";
  const extras = (lead.extras || []).map((e: any) => e.qty > 1 ? `${e.name} ×${e.qty}` : e.name).join(", ") || "Nenhum";
  const title = opts.incomplete ? "⏳ Lead incompleta — LisbonBBQ" : "🔥 Nova Reserva — LisbonBBQ";
  const banner = opts.incomplete
    ? `<p style="margin:0 0 16px;padding:12px 16px;background:#FFF3CD;border-left:4px solid #FFD600;font-size:14px;color:#664d03;">O cliente começou o pedido mas <strong>não finalizou</strong> nos 5 minutos seguintes. Abaixo estão os dados que o site conseguiu recolher.</p>`
    : "";

  // Leads corporate não passam pelo fluxo de reserva: os campos de booking são
  // placeholders (Local "TBD", tradição por defeito, data = hora da submissão).
  // Mostra os dados reais do pedido — incluindo a mensagem, onde vive o detalhe
  // do evento — em vez dos placeholders.
  const rows = isCorporate
    ? `
    <tr><td>Cliente</td><td>${c.name || "—"}</td></tr>
    <tr><td>Email</td><td>${c.email ? `<a href="mailto:${c.email}">${c.email}</a>` : "—"}</td></tr>
    <tr><td>Telefone</td><td>${c.phone || "—"}</td></tr>
    <tr><td>Local</td><td>${lead.summary?.location || "A decidir"}</td></tr>
    <tr><td>Tipo de churrasco</td><td>${lead.corporate?.bbqStyle ? traditionLabel(lead.corporate.bbqStyle) : "Ainda não sei"}</td></tr>
    <tr><td>Data do Evento</td><td>${lead.corporate?.date ? formatDate(lead.corporate.date) : "Por confirmar — ver mensagem"}</td></tr>
    <tr><td>Convidados</td><td>${lead.corporate?.guests || b.guests || "—"} pax</td></tr>
    <tr><td>Mensagem</td><td>${escapeHtml(lead.corporate?.message) || "—"}</td></tr>
    <tr><td>ID</td><td style="font-size:12px;color:#999">${lead.id}</td></tr>`
    : `
    <tr><td>Cliente</td><td>${c.name || "—"}</td></tr>
    <tr><td>Email</td><td>${c.email ? `<a href="mailto:${c.email}">${c.email}</a>` : "—"}</td></tr>
    <tr><td>Telefone</td><td>${c.phone || "—"}</td></tr>
    <tr><td>Data do Evento</td><td>${formatDate(b.date)}</td></tr>
    <tr><td>Local</td><td>${lead.summary?.location || b.locationId || "—"}</td></tr>
    <tr><td>Tradição</td><td><span class="badge">${traditionLabel(b.tradition)}</span></td></tr>
    <tr><td>Horário</td><td>${b.slot || "—"}</td></tr>
    <tr><td>Convidados</td><td>${b.guests || "—"} pax</td></tr>
    <tr><td>Extras</td><td>${extras}</td></tr>
    ${b.locationId === OWN_LOCATION_ID ? `
    <tr><td>Código Postal</td><td>${b.ownVenuePostalCode || "—"}</td></tr>
    <tr><td>Água/Luz no local</td><td>${b.ownVenueHasWaterElectricity ? "✅ Confirmado pelo cliente" : "⚠️ Não confirmado"}</td></tr>
    <tr><td>Aluguer lugares sentados</td><td>${b.ownVenueIncludeSeating ? "Sim — incluir na proposta" : "Não"}</td></tr>` : ""}
    <tr><td>ID</td><td style="font-size:12px;color:#999">${lead.id}</td></tr>`;

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 24px; }
  .card { background: #fff; border: 3px solid #111; max-width: 600px; margin: 0 auto; padding: 32px; }
  h1 { background: #FFD600; color: #111; margin: -32px -32px 24px; padding: 20px 32px; font-size: 22px; border-bottom: 3px solid #111; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  td { padding: 10px 8px; border-bottom: 1px solid #eee; font-size: 15px; }
  td:first-child { font-weight: bold; width: 40%; color: #555; }
  .badge { display: inline-block; background: #FFD600; border: 2px solid #111; padding: 4px 12px; font-weight: bold; border-radius: 4px; }
</style></head>
<body>
<div class="card">
  <h1>${title}</h1>
  ${banner}
  <table>${rows}
  </table>
</div>
</body>
</html>`;
}

function confirmationEmail(lead: any, lang: "pt" | "en" = "pt") {
  const b = lead.booking || {};
  const c = lead.client || {};
  const isCorporate = lead.source === "corporate";

  const en = lang === "en";
  const T = {
    title: en ? "🔥 Request received — LisbonBBQ" : "🔥 Pedido recebido — LisbonBBQ",
    hi: en ? "Hi" : "Olá",
    intro: en
      ? "We've received your request. Our team will be in touch shortly to confirm the details and send your proposal."
      : "Recebemos o teu pedido. A nossa equipa vai entrar em contacto em breve para confirmar os detalhes e enviar proposta.",
    rDate: en ? "Date" : "Data",
    rVenue: en ? "Venue" : "Local",
    rTradition: en ? "Tradition" : "Tradição",
    rSlot: en ? "Time" : "Horário",
    rGuests: en ? "Guests" : "Convidados",
    pax: en ? "pax" : "pax",
    any: en
      ? "Any questions, just reply to this email or contact us directly."
      : "Qualquer dúvida responde a este email ou contacta-nos diretamente.",
    thanks: en ? "Thank you," : "Obrigado,",
    team: en ? "The LisbonBBQ Team" : "Equipa LisbonBBQ",
  };

  // Corporate leads carry placeholder booking data (Local "TBD", etc.), so show a
  // clean, corporate-specific summary instead of the booking-flow fields.
  const rows = isCorporate
    ? `
      ${lead.corporate?.date ? `<tr><td>${T.rDate}</td><td>${formatDate(lead.corporate.date, lang)}</td></tr>` : ""}
      <tr><td>${T.rVenue}</td><td>${lead.summary?.location || (en ? "To be decided" : "A decidir")}</td></tr>
      <tr><td>${T.rTradition}</td><td>${lead.corporate?.bbqStyle ? traditionLabel(lead.corporate.bbqStyle, lang) : (en ? "Not decided yet" : "Ainda não sei")}</td></tr>
      <tr><td>${T.rGuests}</td><td>${lead.corporate?.guests || b.guests || "—"} ${T.pax}</td></tr>`
    : `
      <tr><td>${T.rDate}</td><td>${formatDate(b.date, lang)}</td></tr>
      <tr><td>${T.rVenue}</td><td>${lead.summary?.location || b.locationId || "—"}</td></tr>
      <tr><td>${T.rTradition}</td><td>${traditionLabel(b.tradition, lang)}</td></tr>
      <tr><td>${T.rSlot}</td><td>${b.slot || "—"}</td></tr>
      <tr><td>${T.rGuests}</td><td>${b.guests || "—"} ${T.pax}</td></tr>`;

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body { font-family: Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 24px; }
  .card { background: #fff; border: 3px solid #111; max-width: 600px; margin: 0 auto; padding: 32px; }
  h1 { background: #FFD600; color: #111; margin: -32px -32px 24px; padding: 20px 32px; font-size: 22px; border-bottom: 3px solid #111; }
  p { font-size: 16px; line-height: 1.6; color: #333; }
  .highlight { background: #FFF9C4; border-left: 4px solid #FFD600; padding: 16px; margin: 20px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  td { padding: 10px 8px; border-bottom: 1px solid #eee; font-size: 15px; }
  td:first-child { font-weight: bold; width: 40%; color: #555; }
  .footer { margin-top: 32px; font-size: 13px; color: #999; border-top: 1px solid #eee; padding-top: 16px; }
</style></head>
<body>
<div class="card">
  <h1>${T.title}</h1>
  <p>${T.hi} <strong>${c.name?.split(" ")[0] || ""}!</strong></p>
  <p>${T.intro}</p>
  <div class="highlight">
    <table>${rows}
    </table>
  </div>
  <p>${T.any}</p>
  <p>${T.thanks}<br><strong>${T.team}</strong></p>
  <div class="footer">LisbonBBQ · Lisboa, Portugal · lisbonbbq.pt</div>
</div>
</body>
</html>`;
}

// ─── Código de oferta (/oferta) ──────────────────────────────────────────────
// POST /api/save-lead?task=offer { email, instagram, follows, lang }
// Vive nesta função porque o projeto já está nas 12 funções do plano Hobby e os
// imports para fora de cada rota não são traçados (ver nota no topo).
// O código só segue por email, nunca na resposta: assim ninguém o obtém
// escrevendo o endereço de outra pessoa.
const OFFER_CAMPAIGN = "natal-2026";
const OFFER_VALID_UNTIL = "2027-12-31";
const OFFER_RESEND_AFTER_MS = 60_000;
const OFFER_MAX_PER_HOUR = 60;
// Sem 0/O, 1/I/L: o código pode ser ditado ao telefone.
const OFFER_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function newOfferCode() {
  let c = "";
  for (let i = 0; i < 6; i++) c += OFFER_ALPHABET[randomInt(OFFER_ALPHABET.length)];
  return `LBBQ-${c}`;
}

function cleanInstagram(raw: unknown) {
  const h = String(raw ?? "").trim().toLowerCase()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
  return /^[a-z0-9._]{1,30}$/.test(h) ? h : null;
}

function offerEmail(code: string, lang: "pt" | "en") {
  const en = lang === "en";
  const T = en
    ? {
        pre: `Your code: ${code}. Valid until the end of 2027.`,
        h1: "YOUR NEXT MEAL IS ON US.",
        intro: "Thanks for following us. Here is your code for the next barbecue you organise:",
        how: "How to use it",
        s1: "Request a quote at lisbonbbq.pt for your team, family or friends.",
        s2: "When we get back to you, tell us this code.",
        s3: "Your own meal is taken off the total.",
        cta: "REQUEST A QUOTE",
        terms: "Valid for 1 meal, on events held by 31 December 2027. One code per event. You need to be following @lisbonbbq when you use it.",
        why: "You received this email because this address requested an offer code at lisbonbbq.pt/oferta. Wasn't you? Just ignore it.",
      }
    : {
        pre: `O teu código: ${code}. Válido até final de 2027.`,
        h1: "A TUA PRÓXIMA REFEIÇÃO É POR NOSSA CONTA.",
        intro: "Obrigado por nos seguires. Este é o teu código para o próximo churrasco que organizares:",
        how: "Como usar",
        s1: "Pede orçamento em lisbonbbq.pt para a tua equipa, família ou amigos.",
        s2: "Quando te respondermos, indica este código.",
        s3: "Descontamos a tua refeição no total.",
        cta: "PEDIR ORÇAMENTO",
        terms: "Válido para 1 refeição, em eventos realizados até 31 de dezembro de 2027. Um código por evento. Tens de seguir @lisbonbbq quando o usares.",
        why: "Recebeste este email porque este endereço pediu um código de oferta em lisbonbbq.pt/oferta. Não foste tu? Ignora-o.",
      };
  const font = "font-family:Arial,Helvetica,sans-serif;";
  const step = (n: number, t: string) =>
    `<tr><td width="28" valign="top" style="${font}font-size:15px;line-height:22px;font-weight:900;color:#D91A2A;padding-bottom:8px">${n}.</td><td style="${font}font-size:15px;line-height:22px;color:#1A1A1A;padding-bottom:8px">${t}</td></tr>`;
  return `<!DOCTYPE html>
<html lang="${en ? "en" : "pt"}">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;background-color:#E8E4D8">
<div style="display:none;max-height:0;overflow:hidden">${T.pre}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E8E4D8"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F9F7F2" style="max-width:600px">
<tr><td bgcolor="#1A1A1A" style="padding:16px 24px;${font}font-size:20px;line-height:24px;font-weight:900;color:#F9F7F2">LISBON BARBECUE &amp; CHURRASCO</td></tr>
<tr><td style="padding:32px 28px 8px">
<h1 style="margin:0 0 16px;${font}font-size:28px;line-height:30px;font-weight:900;color:#1A1A1A">${T.h1}</h1>
<p style="margin:0;${font}font-size:16px;line-height:24px;color:#1A1A1A">${T.intro}</p></td></tr>
<tr><td style="padding:20px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#F4B41A" style="border:4px solid #1A1A1A;padding:22px 12px;font-family:'Courier New',Courier,monospace;font-size:32px;line-height:38px;font-weight:700;color:#1A1A1A">${code}</td></tr></table></td></tr>
<tr><td style="padding:8px 28px 0"><p style="margin:0 0 10px;${font}font-size:16px;line-height:22px;font-weight:900;color:#1A1A1A">${T.how}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0">${step(1, T.s1)}${step(2, T.s2)}${step(3, T.s3)}</table></td></tr>
<tr><td style="padding:16px 28px 24px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#D91A2A" style="padding:15px 28px"><a href="https://lisbonbbq.pt/${en ? "?lang=en" : ""}" style="${font}font-size:15px;line-height:18px;font-weight:900;color:#ffffff;text-decoration:none">${T.cta}</a></td></tr></table></td></tr>
<tr><td style="padding:0 28px 28px;${font}font-size:13px;line-height:19px;color:#55524a">${T.terms}</td></tr>
<tr><td bgcolor="#1A1A1A" style="padding:20px 24px;${font}font-size:12px;line-height:18px;color:#cfcabd">${T.why}</td></tr>
</table></td></tr></table></body></html>`;
}

async function requestOffer(req: any, res: any) {
  const b = req.body || {};
  // Campo escondido no formulário: só um bot o preenche.
  if (b.website) return res.status(200).json({ success: true });

  const email = String(b.email ?? "").trim().toLowerCase();
  const instagram = cleanInstagram(b.instagram);
  const lang: "pt" | "en" = b.lang === "en" ? "en" : "pt";
  if (email.length > 200 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(email)) return res.status(400).json({ error: "invalid_email" });
  if (!instagram) return res.status(400).json({ error: "invalid_instagram" });
  if (b.follows !== true) return res.status(400).json({ error: "must_follow" });

  const find = () => supabase.from("offer_codes").select("id, code, status, email_sent_at")
    .eq("campaign", OFFER_CAMPAIGN).eq("email", email).maybeSingle();

  let { data: row, error: findError } = await find();
  if (findError) {
    console.error("[Offer] lookup failed:", findError);
    return res.status(500).json({ error: "save_failed" });
  }

  if (!row) {
    const { count, error: countError } = await supabase.from("offer_codes")
      .select("id", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
    if (countError) {
      console.error("[Offer] count failed:", countError);
      return res.status(500).json({ error: "save_failed" });
    }
    if ((count || 0) >= OFFER_MAX_PER_HOUR) return res.status(429).json({ error: "busy" });

    for (let attempt = 0; attempt < 5 && !row; attempt++) {
      const { data, error } = await supabase.from("offer_codes").insert({
        campaign: OFFER_CAMPAIGN, email, instagram, lang, code: newOfferCode(), valid_until: OFFER_VALID_UNTIL,
      }).select("id, code, status, email_sent_at").single();
      if (data) { row = data; break; }
      if (error?.code !== "23505") {
        console.error("[Offer] insert failed:", error);
        return res.status(500).json({ error: "save_failed" });
      }
      if (error.message.includes("campaign_instagram")) return res.status(409).json({ error: "instagram_used" });
      // Dois pedidos ao mesmo tempo com o mesmo email: fica o primeiro código.
      if (error.message.includes("campaign_email")) row = (await find()).data;
    }
    if (!row) return res.status(500).json({ error: "save_failed" });
  }

  if (row.status !== "issued") return res.status(409).json({ error: "already_used" });

  // Reserva o envio antes de enviar, para duplo clique não dar dois emails: só
  // avança quem ainda encontrar o email_sent_at que leu.
  if (row.email_sent_at && Date.now() - Date.parse(row.email_sent_at) < OFFER_RESEND_AFTER_MS) {
    return res.status(200).json({ success: true });
  }
  const claim = supabase.from("offer_codes").update({ email_sent_at: new Date().toISOString() }).eq("id", row.id);
  const { data: claimed, error: claimError } = await (row.email_sent_at
    ? claim.eq("email_sent_at", row.email_sent_at)
    : claim.is("email_sent_at", null)
  ).select("id");
  if (claimError) {
    console.error("[Offer] claim failed:", claimError);
    return res.status(500).json({ error: "save_failed" });
  }
  if (!claimed?.length) return res.status(200).json({ success: true });

  // O SDK do Resend devolve { error } em vez de lançar exceção.
  let sendError: unknown = null;
  try {
    const { error } = await resend.emails.send({
      from: FROM, to: email, replyTo: NOTIFY_EMAIL,
      subject: lang === "en" ? "🔥 Your offer code" : "🔥 O teu código de oferta",
      html: offerEmail(row.code, lang),
    });
    sendError = error;
  } catch (e) { sendError = e; }
  if (sendError) {
    console.error("[Offer] email failed:", sendError);
    await supabase.from("offer_codes").update({ email_sent_at: null }).eq("id", row.id);
    return res.status(502).json({ error: "email_failed" });
  }

  // Primeiro envio com sucesso deste código: avisa a equipa.
  if (!row.email_sent_at) {
    try {
      const { error } = await resend.emails.send({
        from: FROM, to: NOTIFY_EMAIL, replyTo: email,
        subject: `🎁 Código de oferta pedido: ${row.code}`,
        html: `<p>Código: <strong>${row.code}</strong><br>Email: ${escapeHtml(email)}<br>Instagram: <a href="https://www.instagram.com/${instagram}/">@${instagram}</a></p><p>Antes de aplicar a oferta, confirma que esta conta segue @lisbonbbq e que o código ainda não foi usado (tabela offer_codes no Supabase).</p>`,
      });
      if (error) console.error("[Offer] internal email failed:", error);
    } catch (e) { console.error("[Offer] internal email failed:", e); }
  }
  return res.status(200).json({ success: true });
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (req.query?.task === "offer") return requestOffer(req, res);

  const leadData = req.body;
  const email = leadData?.client?.email || leadData?.email || null;
  const source = leadData?.source || "direct";

  console.log(`[Lead] New submission — email: ${email}, source: ${source}`);

  // 1. Save to Supabase
  let leadId: string | undefined;
  try {
    const { data: inserted, error } = await supabase
      .from("leads")
      .insert({ data: leadData, source, email })
      .select("id")
      .single();
    if (error) {
      console.error("[Lead] Supabase error:", error);
      throw error;
    }
    leadId = inserted?.id;
    console.log("[Lead] Saved to Supabase");
  } catch (err) {
    console.error("[Lead] Supabase failed:", err);
    return res.status(500).json({ success: false, error: "Database error" });
  }

  // Early capture (name + phone collected before the extras step): persist to the
  // database only. The confirmation/notification emails are sent on the final
  // submission, once the client provides their email and chooses extras.
  if (leadData?.stage === "partial") {
    return res.json({ success: true, stage: "partial", message: "Lead parcial guardada." });
  }

  // 2. Send emails via Resend
  const notifyTo = leadData?.target_email || NOTIFY_EMAIL;
  // Client confirmation follows the language of the site the lead came from.
  const lang: "pt" | "en" = leadData?.lang === "en" ? "en" : "pt";
  const clientSubject = lang === "en"
    ? "LisbonBBQ — Request received 🔥"
    : "LisbonBBQ — Pedido recebido 🔥";

  // Tracked independently from the client confirmation below: a Resend outage
  // or a bad client email must not hide the fact that the team was never
  // notified. Failures here leave `internal_notified_at` unset so the
  // retry-failed-notifications cron (every 5 min) picks the lead back up —
  // this is what should have caught the Ricardo Lopes miss on 2026-08-25.
  const [internalResult] = await Promise.allSettled([
    resend.emails.send({
      from: FROM,
      to: notifyTo,
      subject: `🔥 Nova reserva — ${leadData?.client?.name || email}`,
      html: internalEmail(leadData),
    }),
    // Client confirmation (only if we have their email) — best effort, not tracked.
    ...(email ? [resend.emails.send({
      from: FROM,
      to: email,
      subject: clientSubject,
      html: confirmationEmail(leadData, lang),
    })] : []),
  ]);

  if (internalResult.status === "fulfilled") {
    console.log("[Lead] Internal notification sent via Resend");
    if (leadId) {
      await supabase.from("leads").update({
        internal_notified_at: new Date().toISOString(),
        internal_notify_attempts: 1,
      }).eq("id", leadId);
    }
  } else {
    console.error("[Lead] Resend error (internal notification):", internalResult.reason);
    if (leadId) {
      await supabase.from("leads").update({ internal_notify_attempts: 1 }).eq("id", leadId);
    }
  }

  return res.json({ success: true, message: "Lead recebida e processada." });
}
