import {describe,expect,it} from "vitest";
import {allowedTransitions,canTransition} from "./lifecycle.js";
describe("research lifecycle policies",()=>{
 it("allows only explicit project transitions",()=>{
  expect(canTransition("project","draft","active")).toBe(true);
  expect(canTransition("project","draft","completed")).toBe(false);
  expect(allowedTransitions("project","archived")).toEqual([]);
 });
 it("requires review before a protocol can be approved",()=>{
  expect(canTransition("protocol","draft","approved")).toBe(false);
  expect(canTransition("protocol","draft","in_review")).toBe(true);
  expect(canTransition("protocol","in_review","approved")).toBe(true);
  expect(canTransition("protocol","approved","draft")).toBe(false);
 });
 it("keeps completed milestones terminal",()=>{
  expect(canTransition("milestone","in_progress","completed")).toBe(true);
  expect(canTransition("milestone","completed","in_progress")).toBe(false);
  expect(canTransition("milestone","blocked","in_progress")).toBe(true);
 });
});
