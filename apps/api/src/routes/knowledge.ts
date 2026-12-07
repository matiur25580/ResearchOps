import {Router,type Request,type Response} from "express";
import {z} from "zod";
import mongoose from "mongoose";
import {EquipmentBooking,ResearchDecision,ResearchKnowledgeRecord,ResearchProject,ResearchStudy,ResearchProtocol,ResearchMilestone,ResearchDataset,ResearchEquipment,ResearchAuditEvent} from "../models/index.js";
import {requireAuth,requireOrganizationRole} from "../middleware/auth.js";

export const knowledgeRouter=Router();
const objectId=z.string().regex(/^[a-f0-9]{24}$/i);
const managers=["owner","admin","principal_investigator"];
const contributors=[...managers,"researcher","data_steward"];
const reference=z.object({label:z.string().trim().min(2).max(120),url:z.string().url().max(2048).refine(v=>v.startsWith("https://"),"References must use HTTPS.")});
const recordBody=z.object({
 title:z.string().trim().min(3).max(180),
 summary:z.string().trim().min(10).max(2000),
 content:z.string().trim().min(20).max(20000),
 category:z.enum(["methodology","finding","dataset_note","equipment_note","policy","meeting_note","other"]),
 tags:z.array(z.string().trim().min(1).max(40)).max(20).default([]),
 projectId:objectId.optional(),
 studyId:objectId.optional(),
 references:z.array(reference).max(20).default([])
}).refine(v=>!v.studyId||!!v.projectId,{message:"A study link requires a project link."});
const decisionBody=z.object({
 title:z.string().trim().min(3).max(180),
 decisionType:z.enum(["methodology","data_access","resource_allocation","protocol","publication","governance","other"]),
 outcome:z.enum(["approved","rejected","deferred","recorded"]),
 rationale:z.string().trim().min(10).max(4000),
 entityType:z.enum(["project","study","protocol","milestone","dataset","equipment","booking"]).optional(),
 entityId:objectId.optional(),
 projectId:objectId.optional(),
 studyId:objectId.optional(),
 references:z.array(reference).max(20).default([])
}).refine(v=>(!v.entityType&&!v.entityId)||(!!v.entityType&&!!v.entityId),{message:"Entity type and entity ID must be supplied together."}).refine(v=>!v.studyId||!!v.projectId,{message:"A study link requires a project link."});

function pageOptions(req:Request){const page=Math.max(1,Math.min(10000,Number(req.query.page)||1));const limit=Math.max(1,Math.min(100,Number(req.query.limit)||20));return{page,limit,skip:(page-1)*limit};}
function orgId(req:Request){return req.membership!.organizationId;}
function actorId(req:Request){return req.auth!.userId;}
function invalid(res:Response,message:string){res.status(400).json({error:{code:"VALIDATION_ERROR",message}});}
function forbidden(res:Response){res.status(403).json({error:{code:"FORBIDDEN",message:"Your organization role cannot record this information."}});}
async function linkedRecordsValid(org:any,projectId?:string,studyId?:string){
 if(projectId&&!await ResearchProject.exists({_id:projectId,organizationId:org}))return false;
 if(studyId&&!await ResearchStudy.exists({_id:studyId,organizationId:org,...(projectId?{projectId}:{})}))return false;
 return true;
}
function role(roles:string[]){return(req:Request,res:Response,next:()=>void)=>{if(!req.membership||!roles.includes(req.membership.role)){forbidden(res);return;}next();};}

knowledgeRouter.use("/organizations/:organizationId",requireAuth,requireOrganizationRole());

knowledgeRouter.get("/organizations/:organizationId/knowledge",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const filter:any={organizationId:orgId(req)};
 if(typeof req.query.category==="string")filter.category=req.query.category;
 if(typeof req.query.tag==="string")filter.tags=req.query.tag.trim().toLowerCase();
 if(typeof req.query.projectId==="string"){if(!objectId.safeParse(req.query.projectId).success){invalid(res,"Provide a valid project ID.");return;}filter.projectId=req.query.projectId;}
 if(typeof req.query.studyId==="string"){if(!objectId.safeParse(req.query.studyId).success){invalid(res,"Provide a valid study ID.");return;}filter.studyId=req.query.studyId;}
 if(typeof req.query.q==="string"&&req.query.q.trim()){
  const term=req.query.q.trim().slice(0,100).replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  filter.$or=[{title:{$regex:term,$options:"i"}},{summary:{$regex:term,$options:"i"}},{content:{$regex:term,$options:"i"}},{tags:{$regex:term,$options:"i"}}];
 }
 const [items,total]=await Promise.all([ResearchKnowledgeRecord.find(filter).populate("authorId","name email").sort({createdAt:-1}).skip(skip).limit(limit).lean(),ResearchKnowledgeRecord.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});

knowledgeRouter.post("/organizations/:organizationId/knowledge",role(contributors),async(req,res)=>{
 const parsed=recordBody.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid knowledge record and HTTPS references.");return;}
 if(!await linkedRecordsValid(orgId(req),parsed.data.projectId,parsed.data.studyId)){invalid(res,"Linked project and study must exist in this organization, and the study must belong to the project.");return;}
 const record=await ResearchKnowledgeRecord.create({...parsed.data,organizationId:orgId(req),authorId:actorId(req),tags:[...new Set(parsed.data.tags.map(tag=>tag.toLowerCase()))]});
 await ResearchAuditEvent.create({organizationId:orgId(req),actorId:actorId(req),entityType:"knowledge",entityId:record._id,action:"created",metadata:{recordType:"knowledge",recordId:String(record._id),title:record.title}});
 res.status(201).json({record});
});

knowledgeRouter.get("/organizations/:organizationId/decisions",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const filter:any={organizationId:orgId(req)};
 if(typeof req.query.outcome==="string")filter.outcome=req.query.outcome;
 if(typeof req.query.decisionType==="string")filter.decisionType=req.query.decisionType;
 if(typeof req.query.projectId==="string"){if(!objectId.safeParse(req.query.projectId).success){invalid(res,"Provide a valid project ID.");return;}filter.projectId=req.query.projectId;}
 if(typeof req.query.studyId==="string"){if(!objectId.safeParse(req.query.studyId).success){invalid(res,"Provide a valid study ID.");return;}filter.studyId=req.query.studyId;}
 const [items,total]=await Promise.all([ResearchDecision.find(filter).populate("decidedBy","name email").sort({createdAt:-1}).skip(skip).limit(limit).lean(),ResearchDecision.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});

knowledgeRouter.post("/organizations/:organizationId/decisions",role(managers),async(req,res)=>{
 const parsed=decisionBody.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid decision, rationale and matching entity reference.");return;}
 if(!await linkedRecordsValid(orgId(req),parsed.data.projectId,parsed.data.studyId)){invalid(res,"Linked project and study must exist in this organization, and the study must belong to the project.");return;}
 if(parsed.data.entityType&&parsed.data.entityId){
  const entityModels:Record<string,any>={project:ResearchProject,study:ResearchStudy,protocol:ResearchProtocol,milestone:ResearchMilestone,dataset:ResearchDataset,equipment:ResearchEquipment,booking:EquipmentBooking};
  const model=entityModels[parsed.data.entityType];
  if(!await model.exists({_id:parsed.data.entityId,organizationId:orgId(req)})){invalid(res,"The referenced entity does not exist in this organization.");return;}
 }
 const decision=await ResearchDecision.create({...parsed.data,organizationId:orgId(req),decidedBy:actorId(req)});
 await ResearchAuditEvent.create({organizationId:orgId(req),actorId:actorId(req),entityType:"decision",entityId:decision._id,action:"created",metadata:{recordType:"decision",decisionId:String(decision._id),outcome:decision.outcome,title:decision.title}});
 res.status(201).json({decision});
});

knowledgeRouter.get("/organizations/:organizationId/reports",async(req,res)=>{
 const organizationId=orgId(req);
 const tenantObjectId=new mongoose.Types.ObjectId(organizationId);
 const [recordsByCategory,decisionsByOutcome,decisionsByType,auditCount,recentRecords,recentDecisions]=await Promise.all([
  ResearchKnowledgeRecord.aggregate([{$match:{organizationId:tenantObjectId}},{$group:{_id:"$category",count:{$sum:1}}},{$sort:{_id:1}}]),
  ResearchDecision.aggregate([{$match:{organizationId:tenantObjectId}},{$group:{_id:"$outcome",count:{$sum:1}}},{$sort:{_id:1}}]),
  ResearchDecision.aggregate([{$match:{organizationId:tenantObjectId}},{$group:{_id:"$decisionType",count:{$sum:1}}},{$sort:{_id:1}}]),
  ResearchAuditEvent.countDocuments({organizationId}),
  ResearchKnowledgeRecord.countDocuments({organizationId,createdAt:{$gte:new Date(Date.now()-30*24*60*60*1000)}}),
  ResearchDecision.countDocuments({organizationId,createdAt:{$gte:new Date(Date.now()-30*24*60*60*1000)}})
 ]);
 res.json({generatedAt:new Date().toISOString(),knowledge:{total:recordsByCategory.reduce((sum:any,item:any)=>sum+item.count,0),byCategory:recordsByCategory},decisions:{total:decisionsByOutcome.reduce((sum:any,item:any)=>sum+item.count,0),byOutcome:decisionsByOutcome,byType:decisionsByType},audit:{totalEvents:auditCount},last30Days:{knowledgeRecords:recentRecords,decisions:recentDecisions}});
});
