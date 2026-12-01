import { LogOut } from "lucide-react";
import { memberLogout } from "@/app/actions/portal";
import { currentMember } from "@/lib/portal";
import { initials } from "@/lib/format";

/**
 * Signed-in person with a log-out button. Renders nothing when nobody is signed in.
 * `sidebar`: full width with the name always shown, like the main app's account row.
 */
export async function MemberChip({ variant = "compact" }) {
  const member = await currentMember();
  if (!member) return null;
  if (variant === "sidebar") {
    return (
      <div className="flex items-center gap-3 rounded-2xl px-2 py-2">
        <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-lime font-display text-[14px] text-lime-ink">
          {initials(member.holder_name)}
          <span className="absolute -bottom-px -right-px size-3 rounded-full border-2 border-card bg-good" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] leading-tight text-ink">{member.holder_name}</span>
          <span className="block truncate text-[12px] text-muted">{member.email}</span>
        </span>
        <form action={memberLogout}>
          <button
            type="submit"
            aria-label="Log out"
            title="Log out"
            className="grid size-9 place-items-center rounded-xl text-muted transition-colors hover:bg-bad-bg hover:text-bad"
          >
            <LogOut size={16} />
          </button>
        </form>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="grid size-9 place-items-center rounded-full bg-lime font-display text-[13px] text-lime-ink">
        {initials(member.holder_name)}
      </span>
      <span className="hidden min-w-0 sm:block">
        <span className="block max-w-[180px] truncate text-[13px] leading-tight text-ink">{member.holder_name}</span>
        <span className="block max-w-[180px] truncate text-[11.5px] leading-tight text-muted">{member.email}</span>
      </span>
      <form action={memberLogout}>
        <button
          type="submit"
          aria-label="Log out"
          title="Log out"
          className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-ink"
        >
          <LogOut size={16} />
        </button>
      </form>
    </div>
  );
}
