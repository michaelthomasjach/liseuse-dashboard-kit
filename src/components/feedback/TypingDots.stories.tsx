import type { Meta, StoryObj } from "@storybook/react";
import { TypingDots } from "./TypingDots";

/** Trois points qui ondulent : quelqu'un écrit dans une discussion. Fixes si le système réduit les animations. */
const meta: Meta<typeof TypingDots> = {
  title: "Feedback/TypingDots",
  component: TypingDots,
};
export default meta;
type Story = StoryObj<typeof TypingDots>;

export const Seuls: Story = { name: "Points seuls", args: { label: "Quelqu'un écrit" } };

export const Bulle: Story = {
  name: "Dans le fil d'une discussion",
  render: () => (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <TypingDots variant="bubble" label="Marie écrit un message" />
      <span style={{ fontSize: "0.72rem", color: "var(--lq-color-text-muted)" }}>Marie écrit</span>
    </div>
  ),
};

export const Pastille: Story = {
  name: "Sur un bouton",
  render: () => (
    <button type="button" style={{ position: "relative", padding: "6px 10px" }}>
      Discussion
      <TypingDots variant="badge" size={3} />
    </button>
  ),
};
