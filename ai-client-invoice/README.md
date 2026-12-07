# AI Client Invoice

A standalone Next.js app for the AI invoice client, with Auth0-hosted login and
a protected dashboard.

## Requirements

- Node.js 20 LTS or newer
- An Auth0 **Regular Web Application**

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and set the Auth0 application values.
   Generate `AUTH0_SECRET` with `openssl rand -hex 32`.
3. In the Auth0 application, add `http://localhost:3000/auth/callback` to
   **Allowed Callback URLs**, and `http://localhost:3000` to **Allowed Logout
   URLs**.
4. Start the development server with `npm run dev`, then open
   `http://localhost:3000`.

The app's login and logout endpoints are provided by the Auth0 SDK at
`/auth/login` and `/auth/logout`. The dashboard checks the server-side Auth0
session and redirects unauthenticated visitors to the hosted login flow.

Do not commit `.env.local` or production credentials.
