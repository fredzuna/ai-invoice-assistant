import { redirect } from "next/navigation";

import { auth0 } from "@/lib/auth0";
import ChatPanel from "@/components/chat/chat-panel";

export default async function DashboardPage() {
  const session = await auth0.getSession();

  if (!session) {
    redirect("/auth/login?returnTo=%2Fdashboard");
  }

  return (
    <main className="page-shell">
      <ChatPanel />
    </main>
  );
}
