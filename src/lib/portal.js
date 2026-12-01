import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NO_ID, collections } from "./mongo";
import { SESSION_COOKIE, decrypt } from "./session";

/*
 * Data access for the people the owner pays (members). They log in to the same
 * /login page and land in /portal, where they only ever see their own payouts.
 */

const MEMBER_FIELDS = { projection: { _id: 0, password_hash: 0 } };

/** The signed-in member, or null (no redirect). */
export const currentMember = cache(async () => {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session?.memberId) return null;
  const { members } = await collections();
  const member = await members.findOne({ id: Number(session.memberId) }, MEMBER_FIELDS);
  // A login the owner removed stops working at once.
  if (!member?.has_login) return null;
  return member;
});

/** Whether the current session is the owner's (used by the signing page). */
export const isOwnerSession = cache(async () => {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  return Boolean(session?.userId);
});

/**
 * The signed-in member. Sends them to log in, or to set a new password first
 * when they're still on the one-time password the owner gave them.
 */
export async function requireMember(next = "/portal") {
  const member = await currentMember();
  // Goes through sign-out so a stale or removed login can't loop with the proxy.
  if (!member) redirect(`/api/auth/signout?next=${encodeURIComponent(next)}`);
  if (member.must_change_password) redirect(`/portal/password?next=${encodeURIComponent(next)}`);
  return member;
}

/** This member's payouts: only ones the owner has sent to sign, or already signed. */
export const getMemberPayouts = cache(async (member) => {
  const { payouts } = await collections();
  return payouts
    .find(
      {
        owner_id: member.owner_id,
        member_id: member.id,
        $or: [{ sign_token: { $type: "string" } }, { signature: { $type: "object" } }],
      },
      NO_ID,
    )
    .sort({ pay_date: -1, id: -1 })
    .toArray();
});

export const getOwnerName = cache(async (ownerId) => {
  const { users } = await collections();
  const u = await users.findOne({ id: ownerId }, { projection: { _id: 0, name: 1 } });
  return u?.name ?? "Nexarrow Remit";
});

/** This member's monthly card charges and money sent, newest month first. */
export const getMemberEntries = cache(async (member) => {
  const { member_entries } = await collections();
  return member_entries
    .find({ owner_id: member.owner_id, member_id: member.id }, NO_ID)
    .sort({ month: -1, id: -1 })
    .toArray();
});

/** Everything the portal pages show for the signed-in person. */
export async function getPortalData(next) {
  const member = await requireMember(next);
  const [payouts, entries, ownerName] = await Promise.all([
    getMemberPayouts(member),
    getMemberEntries(member),
    getOwnerName(member.owner_id),
  ]);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return { member, payouts, entries, ownerName, today };
}
