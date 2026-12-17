import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ChatPanel from "@/components/chat/chat-panel";

describe("ChatPanel", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the user question and assistant pending state, then the answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ answer: "The invoice is open." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    render(<ChatPanel />);
    const textarea = screen.getByLabelText("Question");
    fireEvent.change(textarea, { target: { value: "What is the invoice status?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(screen.getByText("What is the invoice status?")).toBeInTheDocument();
    expect(screen.getByText("Thinking...")).toBeInTheDocument();

    await waitFor(() =>
      expect(screen.getByText("The invoice is open.")).toBeInTheDocument(),
    );
  });

  it("scrolls the latest message into view", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollIntoView",
    );
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ answer: "The invoice is open." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    try {
      render(<ChatPanel />);
      fireEvent.change(screen.getByRole("textbox", { name: "Question" }), {
        target: { value: "What is my invoice status?" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    } finally {
      if (descriptor) {
        Object.defineProperty(HTMLElement.prototype, "scrollIntoView", descriptor);
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      }
    }
  });
});
