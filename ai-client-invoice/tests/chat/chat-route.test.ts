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

describe("POST /api/chat", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    authMocks.getSession.mockResolvedValue({ user: { sub: "auth0|user" } });
    authMocks.getAccessToken.mockResolvedValue({ token: "access-token" });
  });

  it("uses the same-origin contract and forwards the submission key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ answer: "It is open.", sources: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submission_id: "chat-message-uuid",
          question: "What is the status?",
          history: [
            { role: "user", content: "What is invoice 1?" },
            { role: "assistant", content: "It is open." },
          ],
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ answer: "It is open." });
    expect(authMocks.getAccessToken).toHaveBeenCalledWith();
    expect(fetchMock).toHaveBeenCalledWith(
      "http://ai-service.test/v1/ask",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer access-token",
          "Idempotency-Key": "chat-message-uuid",
        }),
      }),
    );
  });
});
