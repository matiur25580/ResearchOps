import {Router,type Request,type Response} from "express";
import mongoose from "mongoose";
import {z} from "zod";
import {EquipmentBooking,Membership,ResourceApproval,ResearchAuditEvent,ResearchDataset,ResearchEquipment,ResearchMilestone,ResearchProject,ResearchProtocol,ResearchStudy} from "../models/index.js";
import {requireAuth,requireOrganizationRole} from "../middleware/auth.js";
import {canTransition} from "../domain/lifecycle.js";
import {bookingOverlapFilter,isTransactionUnavailable} from "../domain/booking-concurrency.js";
class BookingOperationError extends Error{constructor(public status:number,public code:string,message:string){super(message);}}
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
async function audit(req:Request,entityType:"project"|"study"|"protocol"|"milestone"|"dataset"|"equipment"|"booking",entityId:string,action:"created"|"updated"|"status_changed",fromStatus?:string,toStatus?:string){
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

const datasetCreate=z.object({title:z.string().trim().min(2).max(180),description:z.string().trim().max(4000).optional(),classification:z.enum(["public","internal","confidential","restricted"]).default("internal"),format:z.string().trim().min(1).max(40),recordCount:z.number().int().min(0).optional(),sizeBytes:z.number().int().min(0).optional(),storageReference:z.string().max(2048).url().refine(v=>v.startsWith("https://"),"Storage reference must use HTTPS.").optional(),ownerId:objectId.optional()});
const datasetUpdate=z.object({title:z.string().trim().min(2).max(180).optional(),description:z.string().trim().max(4000).optional(),classification:z.enum(["public","internal","confidential","restricted"]).optional(),format:z.string().trim().min(1).max(40).optional(),recordCount:z.number().int().min(0).nullable().optional(),sizeBytes:z.number().int().min(0).nullable().optional(),storageReference:z.string().url().refine(v=>v.startsWith("https://"),"Storage reference must use HTTPS.").max(2048).nullable().optional()}).refine(v=>Object.keys(v).length>0);
const equipmentCreate=z.object({name:z.string().trim().min(2).max(160),assetCode:z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/i),category:z.string().trim().min(2).max(80),description:z.string().trim().max(3000).optional(),location:z.string().trim().max(240).optional()});
const equipmentUpdate=z.object({name:z.string().trim().min(2).max(160).optional(),category:z.string().trim().min(2).max(80).optional(),description:z.string().trim().max(3000).optional(),location:z.string().trim().max(240).optional()}).refine(v=>Object.keys(v).length>0);
const bookingCreate=z.object({equipmentId:objectId,startAt:z.coerce.date(),endAt:z.coerce.date(),purpose:z.string().trim().min(10).max(2000)}).refine(v=>v.endAt>v.startAt,{message:"Booking end must be after its start."}).refine(v=>v.startAt>new Date(),{message:"Bookings must start in the future."});
const bookingDecision=z.object({decision:z.enum(["approved","rejected"]),reason:z.string().trim().max(1000).optional()});
const datasetRoles=["owner","admin","principal_investigator","data_steward"];
const resourceContributors=["owner","admin","principal_investigator","researcher","data_steward"];
researchRouter.get("/organizations/:organizationId/datasets",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const filter:any={organizationId:orgId(req)};
 if(typeof req.query.status==="string")filter.status=req.query.status;
 if(typeof req.query.classification==="string")filter.classification=req.query.classification;
 const [items,total]=await Promise.all([ResearchDataset.find(filter).sort({updatedAt:-1}).skip(skip).limit(limit).lean(),ResearchDataset.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
researchRouter.post("/organizations/:organizationId/datasets",role(...resourceContributors),async(req,res)=>{
 const parsed=datasetCreate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide valid dataset metadata. Storage references must be HTTPS URLs.");return;}
 const ownerId=parsed.data.ownerId??actorId(req);
 if(!await Membership.exists({organizationId:orgId(req),userId:ownerId,status:"active"})){invalid(res,"Dataset owner must be an active member of this organization.");return;}
 const dataset=await ResearchDataset.create({organizationId:orgId(req),...parsed.data,ownerId,createdBy:actorId(req),updatedBy:actorId(req)});
 await audit(req,"dataset",String(dataset._id),"created");res.status(201).json({dataset});
});
researchRouter.patch("/organizations/:organizationId/datasets/:datasetId",role(...datasetRoles),async(req,res)=>{
 const parsed=datasetUpdate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide at least one valid dataset metadata field.");return;}
 const dataset=await ResearchDataset.findOneAndUpdate({_id:req.params.datasetId,organizationId:orgId(req),status:{$ne:"archived"}},{$set:{...parsed.data,updatedBy:actorId(req)}},{new:true,runValidators:true});
 if(!dataset){missing(res);return;}await audit(req,"dataset",String(dataset._id),"updated");res.json({dataset});
});
researchRouter.patch("/organizations/:organizationId/datasets/:datasetId/status",role(...datasetRoles),async(req,res)=>{
 const parsed=z.object({status:z.enum(["draft","available","archived"])}).safeParse(req.body);if(!parsed.success){invalid(res,"Choose draft, available or archived.");return;}
 const dataset=await ResearchDataset.findOne({_id:req.params.datasetId,organizationId:orgId(req)});if(!dataset){missing(res);return;}
 if(dataset.status==="archived"||dataset.status===parsed.data.status){res.status(409).json({error:{code:"INVALID_TRANSITION",message:"Archived datasets are terminal; choose a different lifecycle state."}});return;}
 const previous=dataset.status;dataset.status=parsed.data.status;dataset.updatedBy=actorId(req);await dataset.save();await audit(req,"dataset",String(dataset._id),"status_changed",previous,dataset.status);res.json({dataset});
});
researchRouter.get("/organizations/:organizationId/equipment",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const filter:any={organizationId:orgId(req)};
 if(typeof req.query.status==="string")filter.availabilityStatus=req.query.status;
 const [items,total]=await Promise.all([ResearchEquipment.find(filter).sort({name:1}).skip(skip).limit(limit).lean(),ResearchEquipment.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
researchRouter.post("/organizations/:organizationId/equipment",role(...managers),async(req,res)=>{
 const parsed=equipmentCreate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid equipment name, asset code and category.");return;}
 const equipment=await ResearchEquipment.create({organizationId:orgId(req),...parsed.data,assetCode:parsed.data.assetCode.toUpperCase(),createdBy:actorId(req),updatedBy:actorId(req)});
 await audit(req,"equipment",String(equipment._id),"created");res.status(201).json({equipment});
});
researchRouter.patch("/organizations/:organizationId/equipment/:equipmentId",role(...managers),async(req,res)=>{
 const parsed=equipmentUpdate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide at least one valid equipment field.");return;}
 const equipment=await ResearchEquipment.findOneAndUpdate({_id:req.params.equipmentId,organizationId:orgId(req),availabilityStatus:{$ne:"retired"}},{$set:{...parsed.data,updatedBy:actorId(req)}},{new:true,runValidators:true});
 if(!equipment){missing(res);return;}await audit(req,"equipment",String(equipment._id),"updated");res.json({equipment});
});
researchRouter.patch("/organizations/:organizationId/equipment/:equipmentId/status",role(...managers),async(req,res)=>{
 const parsed=z.object({status:z.enum(["available","maintenance","retired"])}).safeParse(req.body);if(!parsed.success){invalid(res,"Choose available, maintenance or retired.");return;}
 const equipment=await ResearchEquipment.findOne({_id:req.params.equipmentId,organizationId:orgId(req)});if(!equipment){missing(res);return;}
 if(equipment.availabilityStatus==="retired"||equipment.availabilityStatus===parsed.data.status){res.status(409).json({error:{code:"INVALID_TRANSITION",message:"Retired equipment is terminal; choose a different availability state."}});return;}
 if(parsed.data.status!=="available"&&await EquipmentBooking.exists({organizationId:orgId(req),equipmentId:equipment._id,status:"approved",endAt:{$gt:new Date()}})){res.status(409).json({error:{code:"ACTIVE_BOOKINGS_EXIST",message:"Resolve future approved bookings before changing equipment availability."}});return;}
 const previous=equipment.availabilityStatus;equipment.availabilityStatus=parsed.data.status;equipment.updatedBy=actorId(req);await equipment.save();await audit(req,"equipment",String(equipment._id),"status_changed",previous,equipment.availabilityStatus);res.json({equipment});
});
researchRouter.get("/organizations/:organizationId/equipment/:equipmentId/availability",async(req,res)=>{
 const from=z.coerce.date().safeParse(req.query.from);const to=z.coerce.date().safeParse(req.query.to);
 if(!objectId.safeParse(req.params.equipmentId).success||!from.success||!to.success||to.data<=from.data){invalid(res,"Provide a valid equipment ID and a date range where to is after from.");return;}
 const equipment:any=await ResearchEquipment.findOne({_id:req.params.equipmentId,organizationId:orgId(req)}).lean();if(!equipment){missing(res);return;}
 const bookings=await EquipmentBooking.find({organizationId:orgId(req),equipmentId:equipment._id,status:"approved",startAt:{$lt:to.data},endAt:{$gt:from.data}}).select("startAt endAt status").sort({startAt:1}).lean();
 res.json({equipment:{id:String(equipment._id),name:equipment.name,availabilityStatus:equipment.availabilityStatus},bookings});
});
researchRouter.get("/organizations/:organizationId/bookings",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const filter:any={organizationId:orgId(req)};
 if(typeof req.query.status==="string")filter.status=req.query.status;
 const [items,total]=await Promise.all([EquipmentBooking.find(filter).populate("equipmentId","name assetCode").populate("requestedBy","name email").sort({createdAt:-1}).skip(skip).limit(limit).lean(),EquipmentBooking.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
researchRouter.post("/organizations/:organizationId/bookings",role(...resourceContributors),async(req,res)=>{
 const parsed=bookingCreate.safeParse(req.body);if(!parsed.success){invalid(res,"Provide an equipment ID, a future time range and a clear booking purpose.");return;}
 const session=await mongoose.startSession();let booking:any;
 try{
  await session.withTransaction(async()=>{
   const equipment=await ResearchEquipment.findOneAndUpdate({_id:parsed.data.equipmentId,organizationId:orgId(req),availabilityStatus:"available"},{$inc:{bookingRevision:1}},{new:true,session});
   if(!equipment)throw new BookingOperationError(404,"EQUIPMENT_UNAVAILABLE","Equipment was not found or is not available for booking.");
   const conflict=await EquipmentBooking.exists(bookingOverlapFilter(orgId(req),equipment._id,parsed.data.startAt,parsed.data.endAt)).session(session);
   if(conflict)throw new BookingOperationError(409,"BOOKING_CONFLICT","This equipment already has an overlapping pending or approved booking.");
   const created=await EquipmentBooking.create([{organizationId:orgId(req),...parsed.data,requestedBy:actorId(req)}],{session});
   booking=created[0];
   await ResearchAuditEvent.create([{organizationId:orgId(req),actorId:actorId(req),entityType:"booking",entityId:booking._id,action:"created",fromStatus:null,toStatus:null}],{session});
  });
 }catch(error){
  if(error instanceof BookingOperationError){res.status(error.status).json({error:{code:error.code,message:error.message}});return;}
  if(isTransactionUnavailable(error)){res.status(503).json({error:{code:"BOOKING_TRANSACTIONS_REQUIRED",message:"Equipment booking requires MongoDB transactions. Configure MongoDB as a replica set or sharded cluster, then retry."}});return;}
  throw error;
 }finally{await session.endSession();}
 res.status(201).json({booking});
});
researchRouter.patch("/organizations/:organizationId/bookings/:bookingId/decision",role(...managers),async(req,res)=>{
 const parsed=bookingDecision.safeParse(req.body);if(!parsed.success){invalid(res,"Choose approve or reject and provide an optional reason.");return;}
 const session=await mongoose.startSession();let booking:any;
 try{
  await session.withTransaction(async()=>{
   const pending=await EquipmentBooking.findOne({_id:req.params.bookingId,organizationId:orgId(req),status:"pending"}).session(session);
   if(!pending)throw new BookingOperationError(404,"RESOURCE_NOT_FOUND","The requested research resource was not found in this organization.");
   if(String(pending.requestedBy)===actorId(req))throw new BookingOperationError(403,"SELF_APPROVAL_BLOCKED","Booking requesters cannot approve or reject their own requests.");
   if(parsed.data.decision==="approved"){
    if(pending.startAt<=new Date())throw new BookingOperationError(409,"BOOKING_WINDOW_PASSED","The requested booking window has already started.");
    const equipment=await ResearchEquipment.findOneAndUpdate({_id:pending.equipmentId,organizationId:orgId(req),availabilityStatus:"available"},{$inc:{bookingRevision:1}},{new:true,session});
    if(!equipment)throw new BookingOperationError(409,"EQUIPMENT_UNAVAILABLE","Equipment is no longer available.");
    const conflict=await EquipmentBooking.exists(bookingOverlapFilter(orgId(req),pending.equipmentId,pending.startAt,pending.endAt,String(pending._id),["approved"])).session(session);
    if(conflict)throw new BookingOperationError(409,"BOOKING_CONFLICT","An approved booking now overlaps this request.");
   }
   const decidedAt=new Date();
   const updated=await EquipmentBooking.findOneAndUpdate({_id:pending._id,organizationId:orgId(req),status:"pending"},{$set:{status:parsed.data.decision,decidedBy:actorId(req),decidedAt,decisionReason:parsed.data.reason??""}},{new:true,session,runValidators:true});
   if(!updated)throw new BookingOperationError(409,"BOOKING_CHANGED_CONCURRENTLY","This booking was changed by another request. Refresh and retry.");
   booking=updated;
   await ResourceApproval.create([{organizationId:orgId(req),bookingId:booking._id,actorId:actorId(req),decision:parsed.data.decision,reason:parsed.data.reason??""}],{session});
   await ResearchAuditEvent.create([{organizationId:orgId(req),actorId:actorId(req),entityType:"booking",entityId:booking._id,action:"status_changed",fromStatus:"pending",toStatus:booking.status}],{session});
  });
 }catch(error){
  if(error instanceof BookingOperationError){res.status(error.status).json({error:{code:error.code,message:error.message}});return;}
  if(isTransactionUnavailable(error)){res.status(503).json({error:{code:"BOOKING_TRANSACTIONS_REQUIRED",message:"Equipment booking decisions require MongoDB transactions. Configure MongoDB as a replica set or sharded cluster, then retry."}});return;}
  throw error;
 }finally{await session.endSession();}
 res.json({booking});
});
researchRouter.patch("/organizations/:organizationId/bookings/:bookingId/cancel",async(req,res)=>{
 const booking=await EquipmentBooking.findOne({_id:req.params.bookingId,organizationId:orgId(req),status:{$in:["pending","approved"]}});if(!booking){missing(res);return;}
 const isRequester=String(booking.requestedBy)===actorId(req);const isManager=managers.includes(req.membership!.role);
 if(!isRequester&&!isManager){res.status(403).json({error:{code:"FORBIDDEN",message:"Only the requester or an organization manager can cancel this booking."}});return;}
 if(booking.status==="approved"&&booking.startAt<=new Date()){res.status(409).json({error:{code:"BOOKING_ALREADY_STARTED",message:"An approved booking cannot be cancelled after its start time."}});return;}
 const previous=booking.status;booking.status="cancelled";await booking.save();await audit(req,"booking",String(booking._id),"status_changed",previous,"cancelled");res.json({booking});
});
researchRouter.get("/organizations/:organizationId/bookings/:bookingId/approvals",async(req,res)=>{
 const booking=await EquipmentBooking.findOne({_id:req.params.bookingId,organizationId:orgId(req)}).select("_id");if(!booking){missing(res);return;}
 const items=await ResourceApproval.find({organizationId:orgId(req),bookingId:booking._id}).populate("actorId","name email").sort({createdAt:-1}).lean();res.json({items});
});
