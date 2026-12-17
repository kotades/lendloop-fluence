import { getCurrentActor, isClerkConfigured } from "@/lib/auth";
import { getLendLoopStore } from "@/lib/store";
import { LendLoopApp } from "@/components/LendLoopApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const actor = await getCurrentActor();
  const clerkEnabled = isClerkConfigured();
  const store = getLendLoopStore();

  const publicTools = store.listPublicTools();
  const demoAccounts = clerkEnabled ? [] : store.listDemoUsers();

  return (
    <LendLoopApp
      initialActor={actor}
      initialPublicTools={publicTools}
      clerkEnabled={clerkEnabled}
      demoAccounts={demoAccounts}
    />
  );
}
