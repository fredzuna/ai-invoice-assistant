import { NextResponse } from "next/server";

import {
  AI_ENGINEER_API_URL,
  AUTH0_AUDIENCE,
  auth0,
} from "@/lib/auth0";

type ChatHistoryItem = {
  role: "user" | "assistant";
  content: string;
};

type ChatRequest = {
  submission_id: string;
  question: string;
  history: ChatHistoryItem[];
};

function isChatRequest(value: unknown): value is ChatRequest {
  if (!value || typeof value !== "object") return false;
  const body = value as Record<string, unknown>;
  if (
    Object.keys(body).some(
      (key) => !["submission_id", "question", "history"].includes(key),
    )
  ) {
    return false;
  }
  if (
    typeof body.submission_id !== "string" ||
    body.submission_id.trim().length === 0 ||
    body.submission_id.length > 128
  ) {
    return false;
  }
  if (typeof body.question !== "string") return false;
  const question = body.question.trim();
  if (question.length < 3 || question.length > 2000) return false;
  if (!Array.isArray(body.history) || body.history.length > 20) return false;
  return body.history.every((item) => {
    if (!item || typeof item !== "object") return false;
    const historyItem = item as Record<string, unknown>;
    if (
      Object.keys(historyItem).some((key) => !["role", "content"].includes(key))
    ) {
      return false;
    }
    return (
      (historyItem.role === "user" || historyItem.role === "assistant") &&
      typeof historyItem.content === "string" &&
      historyItem.content.trim().length > 0
    );
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Send a valid chat request." },
      { status: 400 },
    );
  }

  if (!isChatRequest(body)) {
    return NextResponse.json(
      { error: "Check the question and conversation history." },
      { status: 400 },
    );
  }

  let session;
  try {
    session = await auth0.getSession();
  } catch {
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 },
    );
  }
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 },
    );
  }

  if (!AUTH0_AUDIENCE || !AI_ENGINEER_API_URL) {
    return NextResponse.json(
      { error: "The chat service is temporarily unavailable." },
      { status: 503 },
    );
  }  

  let accessToken: string;
  try {
    const tokenSet = await auth0.getAccessToken();
    accessToken = typeof tokenSet === "string" ? tokenSet : tokenSet.token;

    if (!accessToken) {
      return NextResponse.json(
        { error: "Please sign in again." },
        { status: 401 },
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 },
    );
  }

  const tokenParts = accessToken.split(".");
  let tokenHeader: Record<string, unknown> = {};
  try {
    const parsedHeader: unknown = JSON.parse(
      Buffer.from(tokenParts[0] ?? "", "base64url").toString("utf8"),
    );
    if (
      parsedHeader &&
      typeof parsedHeader === "object" &&
      !Array.isArray(parsedHeader)
    ) {
      tokenHeader = parsedHeader as Record<string, unknown>;
    }
  } catch {
    // The token header is not valid base64url JSON.
  }
  console.info("Auth token format", {
    segmentCount: tokenParts.length,
    alg: tokenHeader.alg,
    enc: tokenHeader.enc,
    hasKid: Boolean(tokenHeader.kid),
    AUTH0_AUDIENCE: AUTH0_AUDIENCE,
  });

  const chatRequest = body as ChatRequest;
  let upstream: globalThis.Response;
  try {
    upstream = await fetch(`${AI_ENGINEER_API_URL}/v1/ask`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Idempotency-Key": chatRequest.submission_id,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question: chatRequest.question.trim(),
        history: chatRequest.history,
      }),
    });
  } catch {
    return NextResponse.json(
      { error: "The chat service is temporarily unavailable." },
      { status: 502 },
    );
  }
  if (!upstream.ok) {
    const upstreamBody = await upstream
      .clone()
      .text()
      .catch(() => "<unable to read response body>");
    console.error("Chat upstream error", {
      status: upstream.status,
      body: upstreamBody.replaceAll(accessToken, "[REDACTED]"),
    });
  }

  if (upstream.status === 401) {
    return NextResponse.json(
      { error: "Please sign in again." },
      { status: 401 },
    );
  }
  if (upstream.status === 403) {
    return NextResponse.json(
      { error: "Chat access is not available for this account." },
      { status: 403 },
    );
  }
  if (upstream.status === 422) {
    return NextResponse.json(
      { error: "Check the question and conversation history." },
      { status: 422 },
    );
  }
  if (upstream.status === 503) {
    return NextResponse.json(
      { error: "The chat service is temporarily unavailable." },
      { status: 503 },
    );
  }
  if (!upstream.ok) {
    return NextResponse.json(
      { error: "The chat service is temporarily unavailable." },
      { status: 502 },
    );
  }

  let payload: unknown;
  try {
    payload = await upstream.json();
  } catch {
    return NextResponse.json(
      { error: "The chat service returned an invalid response." },
      { status: 502 },
    );
  }
  if (
    !payload ||
    typeof payload !== "object" ||
    typeof (payload as Record<string, unknown>).answer !== "string" ||
    !(payload as { answer: string }).answer.trim()
  ) {
    return NextResponse.json(
      { error: "The chat service returned an invalid response." },
      { status: 502 },
    );
  }

  return NextResponse.json({
    answer: (payload as { answer: string }).answer,
  });
}
