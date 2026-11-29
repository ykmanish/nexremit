import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { NotificationsBell, UserMenu, WorkspaceSwitcher } from "@/components/shell-parts";
import { Skeleton } from "@/components/ui";
import { getUser, getWorkspace } from "@/lib/dal";

async function Workspace() {
  const { accounts, fy } = await getWorkspace();
  // Only what the switcher shows.
  const slim = accounts.map(({ id, holder_name, platform, usage }) => ({ id, holder_name, platform, usage }));
  return <WorkspaceSwitcher accounts={slim} fy={fy} />;
}

async function SidebarUser() {
  const user = await getUser();
  return <UserMenu user={user} variant="sidebar" />;
}

/** Dashboard heading: greets the user by first name. */
async function Greeting() {
  const { user } = await getWorkspace();
  return <>Hello, {user.name.split(" ")[0]}</>;
}

async function Bell() {
  const { transactions, today } = await getWorkspace();
  return <NotificationsBell pending={transactions.filter((t) => t.calc.pending)} today={today} />;
}

async function TopUser() {
  const user = await getUser();
  return <UserMenu user={user} variant="top" />;
}

export default function AppLayout({ children }) {
  return (
    <AppShell
      workspace={
        <Suspense fallback={<Skeleton className="h-[60px] rounded-2xl" />}>
          <Workspace />
        </Suspense>
      }
      sidebarUser={
        <Suspense
          fallback={
            <div className="flex items-center gap-3 px-2 py-2">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          }
        >
          <SidebarUser />
        </Suspense>
      }
      greeting={
        <Suspense fallback={<span>Hello</span>}>
          <Greeting />
        </Suspense>
      }
      bell={
        <Suspense fallback={<Skeleton className="size-10 shrink-0 rounded-full" />}>
          <Bell />
        </Suspense>
      }
      user={
        <Suspense fallback={<Skeleton className="size-10 shrink-0 rounded-full" />}>
          <TopUser />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
