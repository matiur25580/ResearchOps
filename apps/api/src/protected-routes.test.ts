import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app.js";

describe("protected ResearchOps HTTP route contract", () => {
  const org = "507f1f77bcf86cd799439011";
  const user = "507f1f77bcf86cd799439012";
  const project = "507f1f77bcf86cd799439013";
  const study = "507f1f77bcf86cd799439014";
  const protocol = "507f1f77bcf86cd799439015";
  const milestone = "507f1f77bcf86cd799439016";
  const dataset = "507f1f77bcf86cd799439017";
  const equipment = "507f1f77bcf86cd799439018";
  const booking = "507f1f77bcf86cd799439019";
  const research = `/api/v1/research/organizations/${org}`;
  const knowledge = `/api/v1/knowledge/organizations/${org}`;
  const ethics = `/api/v1/ethics/organizations/${org}`;

  it("rejects unauthenticated requests across every protected route family and method", async () => {
    const responses = await Promise.all([
      request(app).get("/api/v1/auth/me"),
      request(app).post("/api/v1/auth/logout-all"),
      request(app).post("/api/v1/auth/organizations").send({ name: "Example group" }),
      request(app).get(`/api/v1/auth/organizations/${org}/members`),
      request(app).patch(`/api/v1/auth/organizations/${org}/members/${user}/role`).send({ role: "viewer" }),

      request(app).get(`${research}/projects`),
      request(app).post(`${research}/projects`).send({}),
      request(app).get(`${research}/projects/${project}`),
      request(app).patch(`${research}/projects/${project}`).send({ name: "Changed project" }),
      request(app).patch(`${research}/projects/${project}/status`).send({ status: "active" }),
      request(app).get(`${research}/projects/${project}/studies`),
      request(app).post(`${research}/projects/${project}/studies`).send({}),
      request(app).patch(`${research}/studies/${study}`).send({ title: "Changed study" }),
      request(app).patch(`${research}/studies/${study}/status`).send({ status: "active" }),
      request(app).get(`${research}/studies/${study}/protocols`),
      request(app).post(`${research}/studies/${study}/protocols`).send({}),
      request(app).patch(`${research}/protocols/${protocol}`).send({ title: "Changed protocol" }),
      request(app).patch(`${research}/protocols/${protocol}/status`).send({ status: "in_review" }),
      request(app).get(`${research}/projects/${project}/milestones`),
      request(app).post(`${research}/projects/${project}/milestones`).send({}),
      request(app).patch(`${research}/milestones/${milestone}/status`).send({ status: "in_progress" }),
      request(app).get(`${research}/audit-events`),

      request(app).get(`${research}/datasets`),
      request(app).post(`${research}/datasets`).send({}),
      request(app).patch(`${research}/datasets/${dataset}`).send({ title: "Changed dataset" }),
      request(app).patch(`${research}/datasets/${dataset}/status`).send({ status: "available" }),
      request(app).get(`${research}/equipment`),
      request(app).post(`${research}/equipment`).send({}),
      request(app).patch(`${research}/equipment/${equipment}`).send({ name: "Changed equipment" }),
      request(app).patch(`${research}/equipment/${equipment}/status`).send({ status: "maintenance" }),
      request(app).get(`${research}/equipment/${equipment}/availability`),
      request(app).get(`${research}/bookings`),
      request(app).post(`${research}/bookings`).send({}),
      request(app).patch(`${research}/bookings/${booking}/decision`).send({ decision: "approved" }),
      request(app).patch(`${research}/bookings/${booking}/cancel`),
      request(app).get(`${research}/bookings/${booking}/approvals`),

      request(app).get(`${knowledge}/knowledge`),
      request(app).post(`${knowledge}/knowledge`).send({}),
      request(app).get(`${knowledge}/decisions`),
      request(app).post(`${knowledge}/decisions`).send({}),
      request(app).get(`${knowledge}/reports`),

      request(app).get(`${ethics}/reviews`),
      request(app).post(`${ethics}/reviews`).send({}),
      request(app).patch(`${ethics}/reviews/${project}`).send({summary:"Updated ethics submission summary with sufficient details"}),
      request(app).post(`${ethics}/reviews/${project}/submit`),
      request(app).patch(`${ethics}/reviews/${project}/assign`).send({}),
      request(app).post(`${ethics}/reviews/${project}/decision`).send({}),
      request(app).get(`${ethics}/reviews/${project}/events`)
    ]);

    expect(responses).toHaveLength(48);
    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("rejects malformed bearer credentials before touching tenant data", async () => {
    const response = await request(app)
      .get(`${research}/projects`)
      .set("Authorization", "Bearer definitely-not-a-valid-token");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("keeps process health public and independent of database connectivity", async () => {
    const response = await request(app).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: "ok", service: "researchops-api" });
    expect(response.body.timestamp).toBeTypeOf("string");
  });

  it("returns a stable not-found response for unknown routes", async () => {
    const response = await request(app).get("/api/v1/not-a-route");
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("does not expose the Express fingerprint header", async () => {
    const response = await request(app).get("/api/v1/health");
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});
