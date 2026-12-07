import Link from "next/link";
import { redirect } from "next/navigation";

import { auth0 } from "@/lib/auth0";

export default async function DashboardPage() {
  const session = await auth0.getSession();

  if (!session) {
    redirect("/auth/login?returnTo=%2Fdashboard");
  }

  const { user } = session;
  const displayName = user.name ?? user.email ?? "there";

  return (
    <main className="page-shell">
      <section className="login-card dashboard-card" aria-labelledby="dashboard-title">
        <div className="brand-mark" aria-hidden="true">
          AI
        </div>
        <p className="eyebrow">AI Client Invoice</p>
        <h1 id="dashboard-title">Hello, {displayName}</h1>
        <p className="description">
          You are signed in. Your invoice workspace is ready.
        </p>
        {user.email && <p className="account-email">{user.email}</p>}
        <div className="actions">
          <Link className="button button-secondary" href="/">
            Home
          </Link>
          <a className="button button-primary" href="/auth/logout">
            Sign out
          </a>
        </div>
      </section>
    </main>
  );
}
