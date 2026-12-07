import Link from "next/link";

import { auth0 } from "@/lib/auth0";

export default async function HomePage() {
  const session = await auth0.getSession();
  const user = session?.user;

  return (
    <main className="page-shell">
      <section className="login-card" aria-labelledby="page-title">
        <div className="brand-mark" aria-hidden="true">
          AI
        </div>
        <p className="eyebrow">AI Client Invoice</p>
        <h1 id="page-title">
          {user ? "Welcome back" : "Your invoices, in one place"}
        </h1>
        <p className="description">
          {user
            ? `Signed in as ${user.name ?? user.email ?? "your account"}.`
            : "Sign in securely to access your client invoice workspace."}
        </p>
        {user ? (
          <div className="actions">
            <Link className="button button-primary" href="/dashboard">
              Open dashboard
            </Link>
            <a className="button button-secondary" href="/auth/logout">
              Sign out
            </a>
          </div>
        ) : (
          <a className="button button-primary" href="/auth/login">
            Continue with Auth0
          </a>
        )}
        <p className="security-note">
          <span aria-hidden="true">●</span> Secure sign-in powered by Auth0
        </p>
      </section>
    </main>
  );
}
