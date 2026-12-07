import {describe,expect,it} from "vitest";
import {createAccessToken,digestToken,hashPassword,newRefreshToken,verifyAccessToken,verifyPassword} from "./tokens.js";
describe("identity security primitives",()=>{
 it("uses independent salts and verifies password hashes",async()=>{
  const a=await hashPassword("correct horse battery staple");
  const b=await hashPassword("correct horse battery staple");
  expect(a.salt).not.toBe(b.salt);
  expect(await verifyPassword("correct horse battery staple",a.salt,a.hash)).toBe(true);
  expect(await verifyPassword("incorrect password",a.salt,a.hash)).toBe(false);
 });
 it("signs access tokens and rejects tampering and non-canonical encodings",()=>{
  const token=createAccessToken("user-1","session-1");
  expect(verifyAccessToken(token)).toEqual({userId:"user-1",sessionId:"session-1"});
  expect(verifyAccessToken(`${token.slice(0,-1)}x`)).toBeNull();
  expect(verifyAccessToken(`${token}.`)).toBeNull();
  const [header,payload,signature]=token.split(".");
  const alternateLastCharacter=signature!.endsWith("A")?"B":"A";
  expect(verifyAccessToken(`${header}.${payload}.${signature!.slice(0,-1)}${alternateLastCharacter}`)).toBeNull();
 });
 it("generates opaque refresh tokens and stores only digests",()=>{
  const token=newRefreshToken();
  expect(token.length).toBeGreaterThan(40);
  expect(digestToken(token)).not.toBe(token);
  expect(digestToken(token)).toBe(digestToken(token));
 });
});
