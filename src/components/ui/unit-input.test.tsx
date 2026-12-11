import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { UnitInput } from "./unit-input";

describe("UnitInput", () => {
  it("renders the unit suffix after the input and reserves right padding", () => {
    const html = renderToStaticMarkup(
      <UnitInput unit="Ks" value="1,234,567" readOnly />,
    );

    expect(html.indexOf("data-unit-suffix")).toBeGreaterThan(
      html.indexOf("<input"),
    );
    expect(html).toContain(">Ks</span>");
    expect(html).toContain("pr-12");
    expect(html).toContain("pointer-events-none");
  });

  it("keeps the placeholder visible for an empty value", () => {
    const html = renderToStaticMarkup(
      <UnitInput unit="Ks" value="" placeholder="0" readOnly />,
    );

    expect(html).toContain('placeholder="0"');
    expect(html).toContain("data-unit-suffix");
  });

  it("forwards error state attributes to the input", () => {
    const html = renderToStaticMarkup(
      <UnitInput unit="Ks" value="0" readOnly aria-invalid="true" />,
    );

    expect(html).toContain('aria-invalid="true"');
    expect(html.indexOf("data-unit-suffix")).toBeGreaterThan(
      html.indexOf("<input"),
    );
  });

  it("renders no suffix and no reserved padding without a unit", () => {
    const html = renderToStaticMarkup(<UnitInput value="1,234,567" readOnly />);

    expect(html).not.toContain("data-unit-suffix");
    expect(html).not.toContain("pr-12");
  });
});
