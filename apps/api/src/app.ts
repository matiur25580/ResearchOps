import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.WEB_ORIGIN }));
app.use(express.json({ limit: "1mb" }));
app.get("/api/v1/health", (_req,res)=>res.status(200).json({status:"ok",service:"researchops-api",timestamp:new Date().toISOString()}));
app.use((_req,res)=>res.status(404).json({error:{code:"NOT_FOUND",message:"The requested resource was not found."}}));
const errorHandler: ErrorRequestHandler = (error,_req,res,_next)=>{
  const message = env.NODE_ENV === "production" ? "An unexpected error occurred." : error instanceof Error ? error.message : "Unknown error";
  res.status(500).json({error:{code:"INTERNAL_ERROR",message}});
};
app.use(errorHandler);
