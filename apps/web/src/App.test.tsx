import {describe,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {App} from "./App";
describe("ResearchOps research workspace experience",()=>{
 it("renders secure account creation and research workspace messaging",()=>{
  const html=renderToStaticMarkup(<App />);
  expect(html).toContain("Create your research workspace");
  expect(html).toContain("Organization-scoped roles");
  expect(html).toContain("Projects, studies, protocols and milestones");
 });
});
