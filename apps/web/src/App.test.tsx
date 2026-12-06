import {describe,expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {App} from "./App";
describe("ResearchOps shared workspace experience",()=>{
 it("renders secure account access and research workspace messaging",()=>{
  const html=renderToStaticMarkup(<App />);
  expect(html).toContain("Create your research workspace");
  expect(html).toContain("Projects, studies, protocols and milestones");
  expect(html).toContain("Create secure workspace");
 });
});
