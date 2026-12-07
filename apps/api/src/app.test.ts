import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app.js";
import { extractBearerToken } from "./middleware/auth.js";
describe("ResearchOps API foundation",()=>{
  it("returns a database-independent versioned health response",async()=>{
    const response=await request(app).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(response.body.service).toBe("researchops-api");
    expect(response.body.timestamp).toBeTypeOf("string");
  });
  it("protects tenant knowledge endpoints behind organization authentication",async()=>{
    const response=await request(app).get("/api/v1/knowledge/organizations/507f1f77bcf86cd799439011/knowledge");
    expect(response.status).toBe(401);
  });
  it("returns a structured not-found response",async()=>{
    const response=await request(app).get("/api/v1/missing");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("Bearer authorization header parsing",()=>{
 it("extracts bearer tokens case-insensitively with whitespace",()=>{
  expect(extractBearerToken("Bearer abc.def.ghi")).toBe("abc.def.ghi");
  expect(extractBearerToken("bearer   abc.def.ghi")).toBe("abc.def.ghi");
 });
 it("does not strip other schemes or missing headers",()=>{
  expect(extractBearerToken("Basic abc")).toBe("Basic abc");
  expect(extractBearerToken(undefined)).toBeUndefined();
 });
});
