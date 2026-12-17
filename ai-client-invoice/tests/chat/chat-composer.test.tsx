import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import ChatPanel from "@/components/chat/chat-panel";

describe("chat composer", () => {
  it("submits on Enter and preserves Shift+Enter for a newline", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>(() => {
            // Keep the request pending while keyboard submission is checked.
          }),
      ),
    );

    render(<ChatPanel />);
    const composer = screen.getByRole("textbox", { name: "Question" });
    await user.tab();
    expect(composer).toHaveFocus();
    await user.type(composer, "What is my invoice status?");

    const newlineEvent = new KeyboardEvent("keydown", {
      key: "Enter",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    composer.dispatchEvent(newlineEvent);
    expect(newlineEvent.defaultPrevented).toBe(false);
    expect(composer).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Thinking...")).toBeInTheDocument();
  });

  it("rejects blank and out-of-range trimmed questions with feedback", () => {
    render(<ChatPanel />);
    const composer = screen.getByRole("textbox", { name: "Question" });
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();

    fireEvent.change(composer, { target: { value: "  a  " } });
    expect(screen.getByText(/Enter at least 3 characters/)).toBeInTheDocument();
    expect(send).toBeDisabled();

    fireEvent.change(composer, { target: { value: "x".repeat(2001) } });
    expect(send).toBeDisabled();
    expect(screen.getByText("2001/2000 characters")).toBeInTheDocument();

    fireEvent.change(composer, { target: { value: "  valid question  " } });
    expect(send).toBeEnabled();
  });
});
