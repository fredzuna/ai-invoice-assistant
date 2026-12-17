"use client";

import React, { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";

import { redirectToChatLogin } from "@/lib/chat/navigation";

type MessageStatus = "pending" | "complete" | "failed";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: MessageStatus;
  sequence: number;
  createdAt: string;
};

type ActiveConversation = {
  id: string;
  messages: ChatMessage[];
};

type Submission = {
  id: string;
  question: string;
  history: { role: "user" | "assistant"; content: string }[];
  assistantId: string;
};

function createSubmissionId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `chat-message-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getErrorMessage(status: number) {
  if (status === 401) return "Your session expired. Redirecting to sign in.";
  if (status === 403) return "Chat access is not available for this account.";
  if (status === 400 || status === 422) {
    return "Check your question and try again.";
  }
  return "The chat service is temporarily unavailable. You can retry.";
}

export default function ChatPanel() {
  const [conversation, setConversation] = useState<ActiveConversation>(() => ({
    id: createSubmissionId(),
    messages: [],
  }));
  const [question, setQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const sequenceRef = useRef(0);
  const inFlightRef = useRef(false);
  const latestMessageRef = useRef<HTMLElement>(null);
  const [failedSubmission, setFailedSubmission] = useState<Submission | null>(null);
  const messages = conversation.messages;

  useEffect(() => {
    latestMessageRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [messages]);

  function appendExchange(submission: Submission, status: MessageStatus) {
    const now = new Date().toISOString();
    const userMessage: ChatMessage = {
      id: submission.id,
      role: "user",
      content: submission.question,
      status: "complete",
      sequence: ++sequenceRef.current,
      createdAt: now,
    };
    const assistantMessage: ChatMessage = {
      id: submission.assistantId,
      role: "assistant",
      content: "",
      status,
      sequence: ++sequenceRef.current,
      createdAt: now,
    };
    setConversation((current) => ({
      ...current,
      messages: [...current.messages, userMessage, assistantMessage],
    }));
  }

  async function sendSubmission(submission: Submission, isRetry: boolean) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    let safeError = getErrorMessage(0);
    setSubmitting(true);
    setError("");
    if (isRetry) {
      setFailedSubmission(null);
      setConversation((current) => ({
        ...current,
        messages: current.messages.map((message) =>
          message.id === submission.assistantId
            ? { ...message, status: "pending" }
            : message,
        ),
      }));
    }
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submission_id: submission.id,
          question: submission.question,
          history: submission.history,
        }),
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const answer =
        payload && typeof payload === "object"
          ? (payload as Record<string, unknown>).answer
          : undefined;
      if (!response.ok || typeof answer !== "string" || !answer.trim()) {
        if (response.status === 401) {
          redirectToChatLogin();
        }
        safeError = getErrorMessage(response.status);
        throw new Error(safeError);
      }
      setConversation((current) => ({
        ...current,
        messages: current.messages.map((message) =>
          message.id === submission.assistantId
            ? { ...message, content: answer, status: "complete" }
            : message,
        ),
      }));
      setFailedSubmission(null);
    } catch {
      setConversation((current) => ({
        ...current,
        messages: current.messages.map((message) =>
          message.id === submission.assistantId
            ? { ...message, status: "failed" }
            : message,
        ),
      }));
      setFailedSubmission(submission);
      setError(safeError);
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  async function sendQuestion() {
    const trimmed = question.trim();
    if (inFlightRef.current || trimmed.length < 3 || trimmed.length > 2000) return;

    const id = createSubmissionId();
    const submission: Submission = {
      id,
      question: trimmed,
      history: messages
        .filter((message) => message.status === "complete")
        .slice(-20)
        .map(({ role, content }) => ({ role, content })),
      assistantId: `assistant-${id}`,
    };

    appendExchange(submission, "pending");
    setQuestion("");
    await sendSubmission(submission, false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void sendQuestion();
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!inFlightRef.current) {
        void sendQuestion();
      }
    }
  }

  const length = question.trim().length;

  return (
    <section className="chat-card" aria-labelledby="chat-title">
      <header className="chat-header">
        <div>
          <p className="eyebrow">AI support</p>
          <h1 id="chat-title">Invoice chat</h1>
        </div>
      </header>
      <div className="chat-transcript" aria-live="polite">
        {messages.length === 0 ? (
          <p className="chat-empty">Ask a question about your invoices.</p>
        ) : (
          messages.map((message, index) => (
            <article
              className={`chat-message chat-message-${message.role} chat-message-${message.status}`}
              key={message.id}
              ref={index === messages.length - 1 ? latestMessageRef : undefined}
              data-sequence={message.sequence}
              data-created-at={message.createdAt}
            >
              <span className="chat-message-role">
                {message.role === "user" ? "You" : "Assistant"}
              </span>
              {message.status === "pending" ? (
                <span>Thinking...</span>
              ) : message.status === "failed" ? (
                <span>Response unavailable</span>
              ) : (
                <p>{message.content}</p>
              )}
            </article>
          ))
        )}
      </div>
      {error && (
        <p className="chat-error" role="alert">
          {error}
        </p>
      )}
      {failedSubmission && (
        <div className="chat-recovery">
          <button
            className="chat-retry-button"
            type="button"
            disabled={submitting}
            onClick={() => void sendSubmission(failedSubmission, true)}
          >
            Retry response
          </button>
        </div>
      )}
      <form className="chat-composer" onSubmit={submit}>
        <label htmlFor="chat-question">Question</label>
        <textarea
          id="chat-question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleComposerKeyDown}
          rows={3}
          maxLength={2000}
          aria-describedby="chat-question-count"
        />
        <div className="chat-composer-actions">
          <span id="chat-question-count" aria-live="polite">
            {length}/2000 characters
            {length > 0 && length < 3 ? " — Enter at least 3 characters." : ""}
          </span>
          <button type="submit" disabled={submitting || length < 3 || length > 2000}>
            {submitting ? "Sending..." : "Send"}
          </button>
        </div>
      </form>
    </section>
  );
}
