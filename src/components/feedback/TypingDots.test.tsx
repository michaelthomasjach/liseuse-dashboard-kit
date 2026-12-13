import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TypingDots } from "./TypingDots";

describe("TypingDots", () => {
  it("rend trois points, décoratifs sans libellé", () => {
    const html = renderToStaticMarkup(<TypingDots />);
    expect(html.match(/lq-typing-dots__dot/g)).toHaveLength(3);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("role=");
  });

  it("annonce le libellé et applique la variante et la taille", () => {
    const html = renderToStaticMarkup(<TypingDots label="Marie écrit un message" variant="badge" size={3} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Marie écrit un message"');
    expect(html).toContain("lq-typing-dots--badge");
    expect(html).toContain("--lq-typing-dot:3px");
  });
});
