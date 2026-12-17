# AI Client Invoice

A standalone Next.js app for the AI invoice client, with Auth0-hosted login and
a protected dashboard.

## Requirements

- Node.js 20 LTS or newer
- An Auth0 **Regular Web Application**

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set the Auth0 application values,
   `AUTH0_AUDIENCE` for the AI service API, and `AI_ENGINEER_API_URL` for the
   service base URL. Generate `AUTH0_SECRET` with `openssl rand -hex 32`.
3. In the Auth0 application, add `http://localhost:3000/auth/callback` to
   **Allowed Callback URLs**, and `http://localhost:3000` to **Allowed Logout
   URLs**.
4. Start the development server with `npm run dev`, then open
   `http://localhost:3000`.

The app's login and logout endpoints are provided by the Auth0 SDK at
`/auth/login` and `/auth/logout`. The dashboard checks the server-side Auth0
session and redirects unauthenticated visitors to the hosted login flow. The
protected `/dashboard` route provides invoice chat and proxies requests through
the server-side `/api/chat` endpoint.

Do not commit `.env.local` or production credentials.
