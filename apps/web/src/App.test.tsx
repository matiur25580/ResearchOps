import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { App } from "./App";
describe("ResearchOps landing experience",()=>{
  it("communicates product direction without claiming planned features are live",()=>{
    const html=renderToStaticMarkup(<App />);
    expect(html).toContain("Research moves");
    expect(html).toContain("Research projects");
    expect(html).toContain("Shared resources");
    expect(html).toContain("PLANNED");
  });
});
