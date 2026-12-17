import "server-only";

import { Auth0Client } from "@auth0/nextjs-auth0/server";

export const AUTH0_AUDIENCE = process.env.AUTH0_AUDIENCE;
export const auth0 = new Auth0Client({
  authorizationParameters: {
    audience: AUTH0_AUDIENCE,
  },
});

export const AI_ENGINEER_API_URL =
  process.env.AI_ENGINEER_API_URL?.replace(/\/+$/, "");
