import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ChatPanel from "@/components/chat/chat-panel";

const navigationMocks = vi.hoisted(() => ({
  redirectToChatLogin: vi.fn(),
}));

vi.mock("@/lib/chat/navigation", () => navigationMocks);

describe("chat recovery", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("retains a failed question and retries with the same submission ID", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "secret upstream detail" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ answer: "The invoice is open." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<ChatPanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), {
      target: { value: "What is my invoice status?" },
    });
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Response unavailable")).toBeInTheDocument();
    expect(screen.getByText(/temporarily unavailable/)).toBeInTheDocument();
    expect(screen.queryByText(/secret upstream detail/)).not.toBeInTheDocument();
    expect(screen.getByText("What is my invoice status?")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry response" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const firstRequest = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    const retryRequest = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(retryRequest.submission_id).toBe(firstRequest.submission_id);
    expect(retryRequest.question).toBe(firstRequest.question);
    expect(await screen.findByText("The invoice is open.")).toBeInTheDocument();
  });

  it("does not issue duplicate requests while one is in flight", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>(() => {
          // Keep the request pending while repeated submit attempts are made.
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<ChatPanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), {
      target: { value: "What is my invoice status?" },
    });
    const send = screen.getByRole("button", { name: "Send" });
    await user.click(send);
    expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();
    fireEvent.submit(screen.getByRole("textbox", { name: "Question" }).closest("form")!);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("redirects expired sessions through the dashboard login return path", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Please sign in again." }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    render(<ChatPanel />);
    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), {
      target: { value: "What is my invoice status?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(navigationMocks.redirectToChatLogin).toHaveBeenCalledOnce(),
    );
  });
});
