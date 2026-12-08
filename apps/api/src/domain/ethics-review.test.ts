import {describe,expect,it} from "vitest";
import {canTransitionEthicsReview,validApprovalWindow} from "./ethics-review.js";
describe("ethics review lifecycle",()=>{
 it("allows draft submission, review, requested changes and resubmission",()=>{
  expect(canTransitionEthicsReview("draft","submitted")).toBe(true);
  expect(canTransitionEthicsReview("submitted","under_review")).toBe(true);
  expect(canTransitionEthicsReview("under_review","changes_requested")).toBe(true);
  expect(canTransitionEthicsReview("changes_requested","submitted")).toBe(true);
 });
 it("allows decisions and controlled closure only",()=>{
  expect(canTransitionEthicsReview("under_review","approved")).toBe(true);
  expect(canTransitionEthicsReview("under_review","rejected")).toBe(true);
  expect(canTransitionEthicsReview("approved","closed")).toBe(true);
  expect(canTransitionEthicsReview("closed","approved")).toBe(false);
  expect(canTransitionEthicsReview("rejected","submitted")).toBe(false);
 });
 it("requires a future expiry and optional continuing review no later than expiry",()=>{
  const now=new Date("2026-01-01T00:00:00.000Z");
  expect(validApprovalWindow(new Date("2026-12-01"),new Date("2026-06-01"),now)).toBe(true);
  expect(validApprovalWindow(new Date("2025-12-01"),null,now)).toBe(false);
  expect(validApprovalWindow(new Date("2026-12-01"),new Date("2027-01-01"),now)).toBe(false);
  expect(validApprovalWindow(new Date("2026-12-01"),new Date("2025-12-01"),now)).toBe(false);
 });
});
