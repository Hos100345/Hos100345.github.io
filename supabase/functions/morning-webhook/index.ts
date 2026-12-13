// morning-webhook — payment/received מ-Morning, מוקשח.
//
// v14 (27/09/2026) — מעבר למחירון במסד ותמיכה במטבע:
//   • ה-allowlist עברה מקבוע בקוד לטבלת dobble_pricing. שינוי מחיר או
//     הוספת לינק לא דורשת עוד פריסה — רק שורה בטבלה.
//   • המטבע נקבע לפי השורה במחירון ולא קשיח ILS, כדי שספק עתידי
//     במטבע אחר ייקלט בלי שינוי קוד.
//   • נפילה-לאחור לטבלה הקשיחה אם השליפה נכשלת — ☠️ תקלת מסד
//     אסור שתמנע מלקוחה ששילמה את הגישה שלה.
// 24/11/2026 — לינקים של הסטודיו (לא מאצ׳טו): STUDIO_LINKS. נרשמים בסטטוס
//   'studio_home' — לא 'paid', כי 'paid' נתבע ע"י claim_access_code ומעניק גישה
//   למחולל. בלי התראת payment-unknown ובלי auto-claim. ההורדה עצמה נבדקת
//   ב-claim_studio_download לפי productId+אימייל (בלי תלות בסטטוס).
// 13/12/2026 (D-116) — תשלום על הזמנת הדפסה במאצ׳טו: לינק שנמצא ב-matchito_pay_links
//   → RPC mpo_mark_paid (מתאים להזמנה ושולח התראה). נרשם בסטטוס 'matchito_print' —
//   ⛔ לעולם לא 'paid' (זה היה מעניק גישה למחולל). בלי payment-unknown ובלי auto-claim.
//   (המקור כאן = הגרסה החיה v23 + התוספת. הקובץ שהיה בגיט לפני כן היה ישן.)
import { createClient } from "jsr:@supabase/supabase-js@2";

// גיבוי בלבד — משמש רק אם השליפה מ-dobble_pricing נכשלת.
const FALLBACK: Record<string, { amount: number; tier: number; currency: string }> = {
  "dff11dd1-cdfe-4acb-8b3a-2b5f0ece4ab6": { amount: 10, tier: 21, currency: "ILS" },
  "f9dfb94a-4fda-4402-a6ee-cd709d70b38d": { amount: 15, tier: 31, currency: "ILS" },
  "c047d558-0c4c-4c7b-8ca8-3bbdf4c73378": { amount: 25, tier: 57, currency: "ILS" },
  "98c5798e-ab56-436d-9788-021a41e1a0e3": { amount: 5,  tier: 13, currency: "ILS" },
  "a6c11d6f-e388-4447-89f7-561d1fc17738": { amount: 10, tier: 21, currency: "ILS" },
  "a44d8cdf-6761-4e51-82cb-ef724ea7cf9f": { amount: 12, tier: 31, currency: "ILS" },
  "19b4d840-afa3-4019-a10f-687fb3bd2e52": { amount: 15, tier: 57, currency: "ILS" },
};

// לינקים קבועים של הסטודיו (S-38: הדפסה בבית, HOME_PAY_URL). לא מעניקים גישה למחולל.
const STUDIO_LINKS: Record<string, { amount: number; kind: string }> = {
  "61739b91-a9a5-449e-bb40-071faede9079": { amount: 10, kind: "studio_home" },
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method_not_allowed", { status: 405 });

  const hdrs: Record<string, string> = {};
  req.headers.forEach((v, k) => { hdrs[k] = v; });
  console.log("HEADERS=", JSON.stringify(hdrs));

  let payload: any = {};
  let rawText = "";
  try {
    rawText = await req.text();
    payload = rawText ? JSON.parse(rawText) : {};
  } catch {
    console.error("BAD_JSON raw=", rawText);
    return new Response("ok", { status: 200 });
  }
  console.log("RAW_PAYLOAD=", JSON.stringify(payload));

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const p = payload;
  const txArr = Array.isArray(p.transactions) ? p.transactions : [];
  const firstTx = txArr[0] ?? {};

  const email: string | null = p.payer?.email ?? firstTx?.payer?.email ?? null;
  const phone: string | null = p.payer?.phone ?? firstTx?.payer?.phone ?? null;
  const amount: number | null =
    (typeof p.total === "number" ? p.total : null) ??
    (typeof firstTx?.total === "number" ? firstTx.total : null);
  const productId: string | null = p.productId ?? null;
  const extId: string = String(p.id ?? firstTx?.gatewayTransactionId ?? firstTx?.id ?? ("noid_" + Date.now()));

  // ── D-116: תשלום על הזמנת הדפסה במאצ׳טו? ──
  let matchito = false;
  if (productId && !STUDIO_LINKS[productId]) {
    try {
      const { data, error } = await supabase.from("matchito_pay_links")
        .select("product_id").eq("product_id", productId).maybeSingle();
      if (error) throw error;
      matchito = !!data;
    } catch (e) { console.error("MPO_LINK_LOOKUP_FAILED", String(e)); }
  }
  if (matchito) {
    let res: unknown = null;
    try {
      const { data, error } = await supabase.rpc("mpo_mark_paid", {
        p_product: productId, p_amount: amount, p_phone: phone, p_email: email, p_ext: extId,
      });
      if (error) console.error("MPO_RPC_ERROR", JSON.stringify(error)); else res = data;
    } catch (e) { console.error("MPO_RPC_THROW", String(e)); }
    console.log("MPO_RESULT", JSON.stringify(res), "extId=", extId);
    try {
      const { error } = await supabase.from("dobble_transactions").upsert({
        provider: "morning", external_id: extId,
        customer_email: email ? String(email).toLowerCase().trim() : null,
        customer_phone: phone ? String(phone).replace(/\D/g, '') : null,
        amount, tier: null, currency: "ILS",
        status: "matchito_print", // ⛔ לא 'paid'
        raw_payload: payload, updated_at: new Date().toISOString(),
      }, { onConflict: "external_id" });
      if (error) console.error("UPSERT_ERROR", JSON.stringify(error));
    } catch (e) { console.error("UPSERT_THROW", String(e)); }
    return new Response("ok", { status: 200 });
  }

  // ── שליפת המחירון ──
  let known: { amount: number; tier: number; currency: string } | null = null;
  let priceSource = "none";
  const studio = productId ? STUDIO_LINKS[productId] ?? null : null;
  if (productId && !studio) {
    try {
      const { data, error } = await supabase.from("dobble_pricing")
        .select("amount,tier,currency,is_active")
        .eq("provider", "morning").eq("product_id", productId).maybeSingle();
      if (error) throw error;
      if (data && data.is_active) {
        known = { amount: Number(data.amount), tier: data.tier, currency: data.currency };
        priceSource = "db";
      }
    } catch (e) {
      console.error("PRICING_LOOKUP_FAILED", String(e));
    }
    // ☠️ ללא זה — תקלת מסד הייתה חוסמת לקוחה ששילמה.
    if (!known && FALLBACK[productId]) {
      known = FALLBACK[productId];
      priceSource = "fallback";
      console.error("PRICING_FALLBACK_USED productId=", productId);
    }
  }

  let status = "pending";
  let tier: number | null = null;
  let currency = "ILS";

  if (studio && amount != null && Number(amount) === studio.amount) {
    status = studio.kind; // לא 'paid' — לא נתבע ע"י claim_access_code
    priceSource = "studio";
  } else if (known && email && amount != null && Number(amount) === known.amount) {
    status = "paid";
    tier = known.tier;
    currency = known.currency || "ILS";
  } else {
    console.error("NOT_PAID productId=", productId, "amount=", amount, "email=", email, "known=", JSON.stringify(known));
  }

  console.log("RESULT status=", status, "tier=", tier, "currency=", currency, "src=", priceSource, "extId=", extId);

  const cleanEmail = email ? String(email).toLowerCase().trim() : null;

  try {
    const { error } = await supabase.from("dobble_transactions").upsert({
      provider: "morning",
      external_id: extId,
      customer_email: cleanEmail,
      customer_phone: phone ? String(phone).replace(/\D/g, '') : null,
      amount,
      tier,
      currency,
      status,
      raw_payload: payload,
      updated_at: new Date().toISOString(),
    }, { onConflict: "external_id" });
    if (error) console.error("UPSERT_ERROR", JSON.stringify(error));
    else console.log("UPSERT_OK");
  } catch (e) {
    console.error("UPSERT_THROW", String(e));
  }

  if (status === "pending") {
    try {
      await supabase.from("events").insert({
        event: "payment-unknown", code: null, label: cleanEmail, actor: "morning-webhook",
        detail: JSON.stringify({
          productId, amount, priceSource,
          reason: !productId ? "no_product_id"
                : studio ? "amount_mismatch"
                : !known ? "unknown_product_id"
                : !email ? "no_email"
                : "amount_mismatch",
          expected: known ? known.amount : studio ? studio.amount : null,
        }),
      });
    } catch (e) { console.error("ALERT_THROW", String(e)); }
  }

  if (status === "paid" && cleanEmail) {
    try {
      const { data: owned, error: oErr } = await supabase
        .from("dobble_access_codes").select("code,max_order")
        .eq("is_active", true).ilike("created_for", cleanEmail)
        .order("created_at", { ascending: true }).limit(1).maybeSingle();

      if (oErr) console.error("AUTOCLAIM_LOOKUP_ERROR", JSON.stringify(oErr));
      else if (!owned) console.log("AUTOCLAIM_SKIP no existing code for", cleanEmail);
      else {
        const { data: res, error: cErr } = await supabase.rpc("claim_access_code", {
          p_email: cleanEmail, p_code: owned.code,
        });
        if (cErr) console.error("AUTOCLAIM_RPC_ERROR", JSON.stringify(cErr));
        else console.log("AUTOCLAIM_RESULT", JSON.stringify(res));
        try {
          await supabase.from("events").insert({
            event: "auto-claim", code: owned.code, label: null, actor: "morning-webhook",
            detail: JSON.stringify({
              from_tier: owned.max_order ?? 7, paid_tier: tier,
              result: res ?? null, rpc_error: cErr ? cErr.message : null,
            }),
          });
        } catch (e) { console.error("AUTOCLAIM_AUDIT_THROW", String(e)); }
      }
    } catch (e) { console.error("AUTOCLAIM_THROW", String(e)); }
  }

  return new Response("ok", { status: 200 });
});
