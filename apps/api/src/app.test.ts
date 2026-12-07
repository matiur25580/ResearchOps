import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app.js";
describe("ResearchOps API foundation",()=>{
  it("returns a database-independent versioned health response",async()=>{
    const response=await request(app).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(response.body.service).toBe("researchops-api");
    expect(response.body.timestamp).toBeTypeOf("string");
  });
  it("protects tenant knowledge endpoints behind organization authentication",async()=>{\n    const response=await request(app).get("/api/v1/knowledge/organizations/507f1f77bcf86cd799439011/knowledge");\n    expect(response.status).toBe(401);\n  });\n  it("returns a structured not-found response",async()=>{
    const response=await request(app).get("/api/v1/missing");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
