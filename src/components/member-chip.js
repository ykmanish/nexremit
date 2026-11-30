import { LogOut } from "lucide-react";
import { memberLogout } from "@/app/actions/portal";
import { currentMember } from "@/lib/portal";
import { initials } from "@/lib/format";

/** Signed-in person with a log-out button. Renders nothing when nobody is signed in. */
export async function MemberChip() {
  const member = await currentMember();
  if (!member) return null;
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
