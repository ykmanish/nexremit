"use server";

import { revalidatePath } from "next/cache";
import { notifyChange } from "@/lib/live";
import { collections, nextId, nowStamp } from "@/lib/mongo";
import { todayIST, verifySession } from "@/lib/dal";
import { DEFAULT_FREE_LIMIT, eurFromInr, financialYear, inrFromUsdt, num, round, usdtFromEur } from "@/lib/calc";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Re-renders pages here and tells every open page for this owner to refresh. */
function refreshAll(ownerId) {
  revalidatePath("/", "layout");
  notifyChange(ownerId);
}

async function ownsAccount(userId, accountId) {
  const { accounts } = await collections();
  return Boolean(await accounts.findOne({ id: accountId, user_id: userId }, { projection: { _id: 1 } }));
}

/* ───────────────────────── Remittance accounts ───────────────────────── */

export async function saveAccount(prevState, formData) {
  const { userId } = await verifySession();
  const id = num(formData.get("id"));
  const holder = String(formData.get("holder_name") ?? "").trim();
  const platform = String(formData.get("platform") ?? "").trim();
  const exhausted = formData.get("limit_exhausted") === "yes";
  const freeLimit = num(formData.get("free_limit")) || DEFAULT_FREE_LIMIT;
  const opening = exhausted ? freeLimit : num(formData.get("opening_used"));

  const errors = {};
  if (!holder) errors.holder_name = "Who does this account belong to?";
  if (!platform) errors.platform = "Name the remittance platform.";
  if (freeLimit <= 0) errors.free_limit = "Limit must be more than zero.";
  if (opening < 0) errors.opening_used = "Can't be negative.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const fy = financialYear(todayIST());
  const fields = {
    holder_name: holder,
    platform,
    free_limit: freeLimit,
    limit_exhausted: exhausted ? 1 : 0,
    opening_used: Math.min(opening, freeLimit),
    limit_fy: fy,
  };
  const { accounts } = await collections();
  if (id) {
    const res = await accounts.updateOne({ id, user_id: userId }, { $set: fields });
    if (!res.matchedCount) return { ok: false, message: "Account not found." };
  } else {
    await accounts.insertOne({ id: await nextId("accounts"), user_id: userId, ...fields, created_at: nowStamp() });
  }
  refreshAll(userId);
  return { ok: true, at: Date.now() };
}

export async function setLimitExhausted(accountId, exhausted) {
  const { userId } = await verifySession();
  const fy = financialYear(todayIST());
  const { accounts } = await collections();
  await accounts.updateOne(
    { id: num(accountId), user_id: userId },
    { $set: { limit_exhausted: exhausted ? 1 : 0, limit_fy: fy } },
  );
  refreshAll(userId);
  return { ok: true };
}

export async function deleteAccount(accountId) {
  const { userId } = await verifySession();
  const { accounts, transactions } = await collections();
  const used = await transactions.countDocuments({ account_id: num(accountId), user_id: userId });
  if (used > 0) {
    return { ok: false, message: `This account has ${used} record${used > 1 ? "s" : ""}. Delete those first.` };
  }
  await accounts.deleteOne({ id: num(accountId), user_id: userId });
  refreshAll(userId);
  return { ok: true };
}

/* ───────────────────────── Transactions ───────────────────────── */

export async function createRecord(prevState, formData) {
  const { userId } = await verifySession();
  const accountId = num(formData.get("account_id"));
  const remitDate = String(formData.get("remit_date") ?? "");
  const inr = num(formData.get("inr_amount"));
  const rate = num(formData.get("eur_inr_rate"));
  const tdsApplied = formData.get("tds_applied") === "yes";
  const tds = tdsApplied ? num(formData.get("tds_amount")) : 0;
  const eurInput = num(formData.get("eur_received"));
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 500);

  const errors = {};
  if (!accountId || !(await ownsAccount(userId, accountId))) errors.account_id = "Pick a remittance account.";
  if (!DATE_RE.test(remitDate)) errors.remit_date = "Pick the remittance date.";
  if (inr <= 0) errors.inr_amount = "Enter the INR amount you remitted.";
  if (rate <= 0) errors.eur_inr_rate = "Enter the EUR → INR rate.";
  if (tdsApplied && tds <= 0) errors.tds_amount = "Enter the TDS amount.";
  if (tdsApplied && tds >= inr) errors.tds_amount = "TDS can't be more than the principal.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const eur = eurInput > 0 ? round(eurInput, 2) : eurFromInr(inr, rate, tds);

  const { transactions } = await collections();
  const id = await nextId("transactions");
  await transactions.insertOne({
    id,
    user_id: userId,
    account_id: accountId,
    remit_date: remitDate,
    inr_amount: round(inr),
    eur_inr_rate: rate,
    tds_applied: tdsApplied ? 1 : 0,
    tds_amount: round(tds),
    eur_received: eur,
    status: "in_progress",
    usdt_price_eur: null,
    usdt_received: null,
    usdt_sell_inr: null,
    inr_final: null,
    received_date: null,
    notes: notes || null,
    created_at: nowStamp(),
    completed_at: null,
  });

  refreshAll(userId);
  return { ok: true, id, at: Date.now() };
}

export async function completeRecord(prevState, formData) {
  const { userId } = await verifySession();
  const id = num(formData.get("id"));
  const price = num(formData.get("usdt_price_eur"));
  const usdtInput = num(formData.get("usdt_received"));
  const sell = num(formData.get("usdt_sell_inr"));
  const receivedDate = String(formData.get("received_date") ?? "");

  const { transactions } = await collections();
  const tx = await transactions.findOne({ id, user_id: userId });
  if (!tx) return { ok: false, message: "Record not found." };

  const errors = {};
  if (price <= 0) errors.usdt_price_eur = "Enter the USDT buy price in EUR.";
  if (sell <= 0) errors.usdt_sell_inr = "Enter the USDT sell price in INR.";
  if (!DATE_RE.test(receivedDate)) errors.received_date = "Pick the date you received INR.";
  if (Object.keys(errors).length) return { ok: false, errors };

  const usdt = usdtInput > 0 ? round(usdtInput, 4) : usdtFromEur(tx.eur_received, price);
  if (usdt <= 0) return { ok: false, errors: { usdt_received: "Enter the USDT you received." } };
  const finalInr = inrFromUsdt(usdt, sell);

  await transactions.updateOne(
    { id, user_id: userId },
    {
      $set: {
        status: "completed",
        usdt_price_eur: price,
        usdt_received: usdt,
        usdt_sell_inr: sell,
        inr_final: finalInr,
        received_date: receivedDate,
        completed_at: nowStamp(),
      },
    },
  );

  refreshAll(userId);
  return { ok: true, at: Date.now() };
}

/**
 * Closes a record with just the profit you made, no USDT buy/sell details.
 * Final INR is principal + profit, so every total and chart keeps working.
 */
export async function recordProfit(prevState, formData) {
  const { userId } = await verifySession();
  const id = num(formData.get("id"));
  const raw = String(formData.get("profit") ?? "").trim();
  const profit = num(raw);
  const receivedDate = String(formData.get("received_date") ?? "");

  const { transactions } = await collections();
  const tx = await transactions.findOne({ id, user_id: userId });
  if (!tx) return { ok: false, message: "Record not found." };
  if (tx.status === "completed") return { ok: false, message: "This record already has its profit." };

  const errors = {};
  if (!raw || !Number.isFinite(Number(raw.replace(/,/g, "")))) errors.profit = "Enter the profit (use − for a loss).";
  else if (tx.inr_amount + profit <= 0) errors.profit = "A loss can't be bigger than the principal.";
  if (!DATE_RE.test(receivedDate)) errors.received_date = "Pick the date you received INR.";
  else if (receivedDate < tx.remit_date) errors.received_date = "Can't be before the remittance date.";
  if (Object.keys(errors).length) return { ok: false, errors };

  await transactions.updateOne(
    { id, user_id: userId },
    {
      $set: {
        status: "completed",
        usdt_price_eur: null,
        usdt_received: null,
        usdt_sell_inr: null,
        inr_final: round(tx.inr_amount + profit),
        received_date: receivedDate,
        completed_at: nowStamp(),
      },
    },
  );

  refreshAll(userId);
  return { ok: true, at: Date.now() };
}

/**
 * Closes an in-progress record without sale details: it leaves "in transit",
 * keeps its principal and TDS, and never shows a profit.
 */
export async function markTdsOnly(id) {
  const { userId } = await verifySession();
  const { transactions } = await collections();
  const res = await transactions.updateOne(
    { id: num(id), user_id: userId, status: "in_progress" },
    { $set: { status: "tds_marked", completed_at: nowStamp() } },
  );
  refreshAll(userId);
  return res.modifiedCount ? { ok: true } : { ok: false, message: "This record is no longer in progress." };
}

export async function reopenRecord(id) {
  const { userId } = await verifySession();
  const { transactions } = await collections();
  await transactions.updateOne(
    { id: num(id), user_id: userId },
    {
      $set: {
        status: "in_progress",
        usdt_price_eur: null,
        usdt_received: null,
        usdt_sell_inr: null,
        inr_final: null,
        received_date: null,
        completed_at: null,
      },
    },
  );
  refreshAll(userId);
  return { ok: true };
}

export async function deleteRecord(id) {
  const { userId } = await verifySession();
  const { transactions } = await collections();
  await transactions.deleteOne({ id: num(id), user_id: userId });
  refreshAll(userId);
  return { ok: true };
}
