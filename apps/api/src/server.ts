import mongoose from "mongoose";
import { app } from "./app.js";
import { env } from "./config/env.js";
async function start(){
  await mongoose.connect(env.MONGODB_URI);
  app.listen(env.API_PORT,()=>process.stdout.write(`ResearchOps API listening on port ${env.API_PORT}\n`));
}
start().catch((error:unknown)=>{
  process.stderr.write(`API startup failed: ${error instanceof Error ? error.message : "Unknown error"}\n`);
  process.exitCode=1;
});
