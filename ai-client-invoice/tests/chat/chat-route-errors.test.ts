import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getAccessToken: vi.fn(),
}));

vi.mock("@/lib/auth0", () => ({
  auth0: authMocks,
  AUTH0_AUDIENCE: "https://api.example",
  AI_ENGINEER_API_URL: "http://ai-service.test",
}));

import { POST } from "@/app/api/chat/route";

function request(body: unknown) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validBody = {
  submission_id: "chat-message-uuid",
  question: "What is the status?",
  history: [],
};

describe("POST /api/chat error handling", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authMocks.getSession.mockResolvedValue({ user: { sub: "auth0|user" } });
    authMocks.getAccessToken.mockResolvedValue({ token: "access-token" });
    vi.stubGlobal("fetch", vi.fn());
  });

  it("rejects malformed, oversized, and tenant-bearing browser contracts", async () => {
    for (const body of [
      { ...validBody, question: "  " },
      { ...validBody, history: Array.from({ length: 21 }, () => ({ role: "user", content: "x" })) },
      { ...validBody, tenant_id: "acme" },
    ]) {
      const response = await POST(request(body));
      expect(response.status).toBe(400);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("requires a session and maps upstream failures without leaking details", async () => {
    authMocks.getSession.mockResolvedValueOnce(null);
    const unauthenticated = await POST(request(validBody));
    expect(unauthenticated.status).toBe(401);

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response("private token internal exception", { status: 403 }),
    );
    const forbidden = await POST(request(validBody));
    expect(forbidden.status).toBe(403);
    expect(await forbidden.text()).not.toContain("private token");

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response("internal details", { status: 500 }),
    );
    const upstreamFailure = await POST(request(validBody));
    expect(upstreamFailure.status).toBe(502);
    expect(await upstreamFailure.text()).not.toContain("internal details");
  });

  it("rejects malformed and empty successful answers", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ answer: "  " }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(new Response("not-json", { status: 200 }));

    expect((await POST(request(validBody))).status).toBe(502);
    expect((await POST(request(validBody))).status).toBe(502);
  });
});
