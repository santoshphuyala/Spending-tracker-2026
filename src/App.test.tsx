import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import App from "./App";

// Server-render smoke test: catches import/render-time crashes (the class
// of bug that previously left the repo with no entry point at all) without
// needing a DOM. Interactive behavior is covered by the lib unit tests.
describe("App smoke render", () => {
  it("renders the tracker shell without crashing", () => {
    const html = renderToString(<App />);
    expect(html).toContain("खर्च ट्र्याकर प्रो"); // default UI language: Nepali
    expect(html).toContain("रू 0");
  });
});
