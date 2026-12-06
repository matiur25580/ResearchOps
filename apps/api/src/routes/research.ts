import {Router,type Request,type Response} from "express";
import {z} from "zod";
import {Membership,ResearchAuditEvent,ResearchMilestone,ResearchProject,ResearchProtocol,ResearchStudy} from "../models/index.js";
import {requireAuth,requireOrganizationRole} from "../middleware/auth.js";
import {canTransition} from "../domain/lifecycle.js";
export const researchRouter=Router();
const objectId=z.string().regex(/^[a-f0-9]{24}$/i,"A valid resource ID is required.");
const projectCreate=z.object({name:z.string().trim().min(2).max(160),code:z.string().trim().min(2).max(32).regex(/^[a-z0-9-]+$/i),description:z.string().trim().max(4000).optional(),ownerId:objectId.optional()});
const projectUpdate=z.object({name:z.string().trim().min(2).max(160).optional(),description:z.string().trim().max(4000).optional(),ownerId:objectId.optional()}).refine(v=>Object.keys(v).length>0);
const studyCreate=z.object({title:z.string().trim().min(2).max(180),code:z.string().trim().min(2).max(32).regex(/^[a-z0-9-]+$/i),objective:z.string().trim().max(4000).optional(),studyType:z.enum(["observational","experimental","clinical","computational","qualitative","other"]).optional(),leadId:objectId.optional(),startDate:z.coerce.date().optional(),endDate:z.coerce.date().optional()}).refine(v=>!v.startDate||!v.endDate||v.endDate>=v.startDate,{message:"End date must be on or after start date."});
const studyUpdate=z.object({title:z.string().trim().min(2).max(180).optional(),objective:z.string().trim().max(4000).optional(),studyType:z.enum(["observational","experimental","clinical","computational","qualitative","other"]).optional(),leadId:objectId.optional(),startDate:z.coerce.date().nullable().optional(),endDate:z.coerce.date().nullable().optional()}).refine(v=>Object.keys(v).length>0);
const protocolCreate=z.object({title:z.string().trim().min(2).max(180),summary:z.string().trim().max(5000).optional(),version:z.number().int().min(1).max(999).default(1)});
const protocolUpdate=z.object({title:z.string().trim().min(2).max(180).optional(),summary:z.string().trim().max(5000).optional()}).refine(v=>Object.keys(v).length>0);
const milestoneCreate=z.object({title:z.string().trim().min(2).max(180),description:z.string().trim().max(3000).optional(),studyId:objectId.optional(),dueDate:z.coerce.date().optional(),assigneeId:objectId.optional()});
const statusBody=z.object({status:z.string().min(1).max(32)});
const managers=["owner","admin","principal_investigator"];
const contributors=[...managers,"researcher"];
function role(...roles:string[]){return(req:Request,res:Response,next:()=>void)=>{if(!req.membership||!roles.includes(req.membership.role)){res.status(403).json({error:{code:"FORBIDDEN",message:"Your organization role cannot perform this action."}});return;}next();};}
function invalid(res:Response,message:string){res.status(400).json({error:{code:"VALIDATION_ERROR",message}});}
function missing(res:Response){res.status(404).json({error:{code:"RESOURCE_NOT_FOUND",message:"The requested research resource was not found in this organization."}});}
const orgId=(req:Request)=>req.membership!.organizationId;
const actorId=(req:Request)=>req.auth!.userId;
async function audit(req:Request,entityType:"project"|"study"|"protocol"|"milestone",entityId:string,action:"created"|"updated"|"status_changed",fromStatus?:string,toStatus?:string){
 await ResearchAuditEvent.create({organizationId:orgId(req),actorId:actorId(req),entityType,entityId,action,fromStatus:fromStatus??null,toStatus:toStatus??null});
}
function pageOptions(req:Request){const page=Math.max(1,Math.min(10000,Number(req.query.page)||1));const limit=Math.max(1,Math.min(100,Number(req.query.limit)||20));return{page,limit,skip:(page-1)*limit};}
researchRouter.use("/organizations/:organizationId",requireAuth,requireOrganizationRole());
researchRouter.get("/organizations/:organizationId/projects",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const filter:any={organizationId:orgId(req)};
 if(typeof req.query.status==="string")filter.status=req.query.status;
 const [items,total]=await Promise.all([ResearchProject.find(filter).sort({updatedAt:-1}).skip(skip).limit(limit).lean(),ResearchProject.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
researchRouter.post("/organizations/:organizationId/projects",role(...managers),async(req,res)=>{
 const parsed=projectCreate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid project name, unique code and optional description.");return;}
 const ownerId=parsed.data.ownerId??actorId(req);
 if(!await Membership.exists({organizationId:orgId(req),userId:ownerId,status:"active"})){res.status(400).json({error:{code:"INVALID_OWNER",message:"Project owner must be an active member of this organization."}});return;}
 const project=await ResearchProject.create({organizationId:orgId(req),...parsed.data,code:parsed.data.code.toUpperCase(),ownerId,createdBy:actorId(req),updatedBy:actorId(req)});
 await audit(req,"project",String(project._id),"created");
 res.status(201).json({project});
});
researchRouter.get("/organizations/:organizationId/projects/:projectId",async(req,res)=>{
 if(!objectId.safeParse(req.params.projectId).success){missing(res);return;}
 const project=await ResearchProject.findOne({_id:req.params.projectId,organizationId:orgId(req)}).lean();if(!project){missing(res);return;}
 res.json({project});
});
researchRouter.patch("/organizations/:organizationId/projects/:projectId",role(...managers),async(req,res)=>{
 const parsed=projectUpdate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide at least one valid project field.");return;}
 if(parsed.data.ownerId&&!await Membership.exists({organizationId:orgId(req),userId:parsed.data.ownerId,status:"active"})){res.status(400).json({error:{code:"INVALID_OWNER",message:"Project owner must be an active member of this organization."}});return;}
 const project=await ResearchProject.findOneAndUpdate({_id:req.params.projectId,organizationId:orgId(req),status:{$ne:"archived"}},{$set:{...parsed.data,updatedBy:actorId(req)}},{new:true,runValidators:true});
 if(!project){missing(res);return;}await audit(req,"project",String(project._id),"updated");res.json({project});
});
researchRouter.patch("/organizations/:organizationId/projects/:projectId/status",role(...managers),async(req,res)=>{
 const parsed=statusBody.safeParse(req.body);if(!parsed.success||!["draft","active","on_hold","completed","archived"].includes(parsed.data.status)){invalid(res,"Choose a supported project status.");return;}
 const project=await ResearchProject.findOne({_id:req.params.projectId,organizationId:orgId(req)});if(!project){missing(res);return;}
 if(!canTransition("project",project.status,parsed.data.status)){res.status(409).json({error:{code:"INVALID_TRANSITION",message:`Project cannot move from ${project.status} to ${parsed.data.status}.`}});return;}
 const previous=project.status;project.status=parsed.data.status as typeof project.status;project.updatedBy=actorId(req);await project.save();await audit(req,"project",String(project._id),"status_changed",previous,project.status);res.json({project});
});
researchRouter.get("/organizations/:organizationId/projects/:projectId/studies",async(req,res)=>{
 const project=await ResearchProject.findOne({_id:req.params.projectId,organizationId:orgId(req)}).select("_id");if(!project){missing(res);return;}
 const {page,limit,skip}=pageOptions(req);const filter={organizationId:orgId(req),projectId:project._id};
 const [items,total]=await Promise.all([ResearchStudy.find(filter).sort({updatedAt:-1}).skip(skip).limit(limit).lean(),ResearchStudy.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
researchRouter.post("/organizations/:organizationId/projects/:projectId/studies",role(...contributors),async(req,res)=>{
 const parsed=studyCreate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide valid study details and a valid date range.");return;}
 const project=await ResearchProject.findOne({_id:req.params.projectId,organizationId:orgId(req)}).select("_id");if(!project){missing(res);return;}
 const leadId=parsed.data.leadId??actorId(req);if(!await Membership.exists({organizationId:orgId(req),userId:leadId,status:"active"})){res.status(400).json({error:{code:"INVALID_LEAD",message:"Study lead must be an active member of this organization."}});return;}
 const study=await ResearchStudy.create({organizationId:orgId(req),projectId:project._id,...parsed.data,code:parsed.data.code.toUpperCase(),leadId,createdBy:actorId(req),updatedBy:actorId(req)});
 await audit(req,"study",String(study._id),"created");res.status(201).json({study});
});
researchRouter.patch("/organizations/:organizationId/studies/:studyId",role(...contributors),async(req,res)=>{
 const parsed=studyUpdate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide at least one valid study field.");return;}
 if(parsed.data.leadId&&!await Membership.exists({organizationId:orgId(req),userId:parsed.data.leadId,status:"active"})){res.status(400).json({error:{code:"INVALID_LEAD",message:"Study lead must be an active member of this organization."}});return;}
 const study=await ResearchStudy.findOneAndUpdate({_id:req.params.studyId,organizationId:orgId(req),status:{$nin:["completed","archived"]}},{$set:{...parsed.data,updatedBy:actorId(req)}},{new:true,runValidators:true});
 if(!study){missing(res);return;}await audit(req,"study",String(study._id),"updated");res.json({study});
});
researchRouter.patch("/organizations/:organizationId/studies/:studyId/status",role(...managers),async(req,res)=>{
 const parsed=statusBody.safeParse(req.body);if(!parsed.success||!["draft","planned","active","paused","completed","archived"].includes(parsed.data.status)){invalid(res,"Choose a supported study status.");return;}
 const study=await ResearchStudy.findOne({_id:req.params.studyId,organizationId:orgId(req)});if(!study){missing(res);return;}
 if(!canTransition("study",study.status,parsed.data.status)){res.status(409).json({error:{code:"INVALID_TRANSITION",message:`Study cannot move from ${study.status} to ${parsed.data.status}.`}});return;}
 const previous=study.status;study.status=parsed.data.status as typeof study.status;study.updatedBy=actorId(req);await study.save();await audit(req,"study",String(study._id),"status_changed",previous,study.status);res.json({study});
});
researchRouter.get("/organizations/:organizationId/studies/:studyId/protocols",async(req,res)=>{
 const study=await ResearchStudy.findOne({_id:req.params.studyId,organizationId:orgId(req)}).select("projectId");if(!study){missing(res);return;}
 const items=await ResearchProtocol.find({organizationId:orgId(req),studyId:study._id}).sort({version:-1}).lean();res.json({items});
});
researchRouter.post("/organizations/:organizationId/studies/:studyId/protocols",role(...contributors),async(req,res)=>{
 const parsed=protocolCreate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid protocol title, summary and version.");return;}
 const study=await ResearchStudy.findOne({_id:req.params.studyId,organizationId:orgId(req)});if(!study){missing(res);return;}
 const protocol=await ResearchProtocol.create({organizationId:orgId(req),projectId:study.projectId,studyId:study._id,...parsed.data,authoredBy:actorId(req),createdBy:actorId(req)});
 await audit(req,"protocol",String(protocol._id),"created");res.status(201).json({protocol});
});
researchRouter.patch("/organizations/:organizationId/protocols/:protocolId",role(...contributors),async(req,res)=>{
 const parsed=protocolUpdate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide at least one valid protocol field.");return;}
 const protocol=await ResearchProtocol.findOneAndUpdate({_id:req.params.protocolId,organizationId:orgId(req),status:"draft"},{$set:parsed.data},{new:true,runValidators:true});
 if(!protocol){missing(res);return;}await audit(req,"protocol",String(protocol._id),"updated");res.json({protocol});
});
researchRouter.patch("/organizations/:organizationId/protocols/:protocolId/status",async(req,res)=>{
 const parsed=statusBody.safeParse(req.body);if(!parsed.success||!["draft","in_review","approved","retired"].includes(parsed.data.status)){invalid(res,"Choose a supported protocol status.");return;}
 const protocol=await ResearchProtocol.findOne({_id:req.params.protocolId,organizationId:orgId(req)});if(!protocol){missing(res);return;}
 const target=parsed.data.status;
 if(!canTransition("protocol",protocol.status,target)){res.status(409).json({error:{code:"INVALID_TRANSITION",message:`Protocol cannot move from ${protocol.status} to ${target}.`}});return;}
 if(target==="in_review"&&!contributors.includes(req.membership!.role)){res.status(403).json({error:{code:"FORBIDDEN",message:"Your role cannot submit protocols for review."}});return;}
 if(target==="approved"||target==="retired"){
  if(!managers.includes(req.membership!.role)){res.status(403).json({error:{code:"FORBIDDEN",message:"Only a principal investigator or organization administrator can approve or retire protocols."}});return;}
  if(String(protocol.authoredBy)===actorId(req)){res.status(403).json({error:{code:"SELF_APPROVAL_BLOCKED",message:"Protocol authors cannot approve their own protocol."}});return;}
 }
 const previous=protocol.status;protocol.status=target as typeof protocol.status;
 if(target==="approved"){protocol.reviewedBy=actorId(req);protocol.reviewedAt=new Date();}
 await protocol.save();await audit(req,"protocol",String(protocol._id),"status_changed",previous,protocol.status);res.json({protocol});
});
researchRouter.get("/organizations/:organizationId/projects/:projectId/milestones",async(req,res)=>{
 const project=await ResearchProject.findOne({_id:req.params.projectId,organizationId:orgId(req)}).select("_id");if(!project){missing(res);return;}
 const items=await ResearchMilestone.find({organizationId:orgId(req),projectId:project._id}).sort({dueDate:1,createdAt:1}).lean();res.json({items});
});
researchRouter.post("/organizations/:organizationId/projects/:projectId/milestones",role(...contributors),async(req,res)=>{
 const parsed=milestoneCreate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid milestone title and optional assignment/date.");return;}
 const project=await ResearchProject.findOne({_id:req.params.projectId,organizationId:orgId(req)}).select("_id");if(!project){missing(res);return;}
 if(parsed.data.studyId){const study=await ResearchStudy.findOne({_id:parsed.data.studyId,projectId:project._id,organizationId:orgId(req)}).select("_id");if(!study){res.status(400).json({error:{code:"INVALID_STUDY_REFERENCE",message:"The selected study does not belong to this project."}});return;}}
 if(parsed.data.assigneeId&&!await Membership.exists({organizationId:orgId(req),userId:parsed.data.assigneeId,status:"active"})){res.status(400).json({error:{code:"INVALID_ASSIGNEE",message:"Milestone assignee must be an active member of this organization."}});return;}
 const milestone=await ResearchMilestone.create({organizationId:orgId(req),projectId:project._id,...parsed.data,createdBy:actorId(req),updatedBy:actorId(req)});
 await audit(req,"milestone",String(milestone._id),"created");res.status(201).json({milestone});
});
researchRouter.patch("/organizations/:organizationId/milestones/:milestoneId/status",role(...contributors),async(req,res)=>{
 const parsed=statusBody.safeParse(req.body);if(!parsed.success||!["planned","in_progress","blocked","completed","cancelled"].includes(parsed.data.status)){invalid(res,"Choose a supported milestone status.");return;}
 const milestone=await ResearchMilestone.findOne({_id:req.params.milestoneId,organizationId:orgId(req)});if(!milestone){missing(res);return;}
 if(!canTransition("milestone",milestone.status,parsed.data.status)){res.status(409).json({error:{code:"INVALID_TRANSITION",message:`Milestone cannot move from ${milestone.status} to ${parsed.data.status}.`}});return;}
 const previous=milestone.status;milestone.status=parsed.data.status as typeof milestone.status;milestone.updatedBy=actorId(req);milestone.completedAt=milestone.status==="completed"?new Date():null;await milestone.save();
 await audit(req,"milestone",String(milestone._id),"status_changed",previous,milestone.status);res.json({milestone});
});
researchRouter.get("/organizations/:organizationId/audit-events",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const [items,total]=await Promise.all([ResearchAuditEvent.find({organizationId:orgId(req)}).sort({createdAt:-1}).skip(skip).limit(limit).lean(),ResearchAuditEvent.countDocuments({organizationId:orgId(req)})]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
