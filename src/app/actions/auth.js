"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { collections, nextId, nowStamp } from "@/lib/mongo";
import { createMemberSession, createSession, deleteSession } from "@/lib/session";
import { safeNext } from "@/lib/next-path";
import { SIGNUPS_OPEN } from "@/lib/config";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUPLICATE_KEY = 11000;

export async function signup(prevState, formData) {
  // Checked here too, so the action can't be called directly while sign-ups are off.
  if (!SIGNUPS_OPEN) return { message: "Sign-ups are closed. Ask the owner for access." };
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const errors = {};
  if (name.length < 2) errors.name = "Enter your name.";
  if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";
  if (password.length < 8) errors.password = "Use at least 8 characters.";
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    errors.password = "Mix letters and numbers.";
  if (Object.keys(errors).length) return { errors, values: { name, email } };

  const { users } = await collections();
  const taken = { errors: { email: "An account with this email already exists." }, values: { name, email } };
  if (await users.findOne({ email }, { projection: { _id: 1 } })) return taken;

  const hash = await bcrypt.hash(password, 10);
  const id = await nextId("users");
  try {
    await users.insertOne({ id, name, email, password_hash: hash, created_at: nowStamp() });
  } catch (error) {
    // Two sign-ups with the same email at once: the unique index catches the second.
    if (error?.code === DUPLICATE_KEY) return taken;
    throw error;
  }

  await createSession(id);
  redirect("/dashboard");
}

export async function login(prevState, formData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"), null);

  if (!email || !password) return { message: "Enter your email and password.", values: { email } };

  const { users, members } = await collections();
  const user = await users.findOne({ email }, { projection: { _id: 0, id: 1, password_hash: 1 } });
  if (user) {
    if (!(await bcrypt.compare(password, user.password_hash))) return { message: "That email and password don't match.", values: { email } };
    await createSession(user.id);
    redirect(next && !next.startsWith("/portal") && !next.startsWith("/sign/") ? next : "/dashboard");
  }

  // People the owner pays log in here too, with the login the owner set up for them.
  const member = await members.findOne(
    { email, has_login: true },
    { projection: { _id: 0, id: 1, password_hash: 1, must_change_password: 1 } },
  );
  const ok = member?.password_hash ? await bcrypt.compare(password, member.password_hash) : false;
  if (!ok) return { message: "That email and password don't match.", values: { email } };

  await members.updateOne({ id: member.id }, { $set: { last_login_at: nowStamp() } });
  await createMemberSession(member.id);
  const target = next && (next.startsWith("/portal") || next.startsWith("/sign/")) ? next : "/portal";
  // First login: replace the one-time password before anything else.
  redirect(member.must_change_password ? `/portal/password?next=${encodeURIComponent(target)}` : target);
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
