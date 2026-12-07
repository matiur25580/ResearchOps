import {Router,type Request,type Response} from "express";
import {z} from "zod";
import {EthicsReview,EthicsReviewEvent,Membership,ResearchProject,ResearchProtocol,ResearchStudy} from "../models/index.js";
import {requireAuth,requireOrganizationRole} from "../middleware/auth.js";
import {canTransitionEthicsReview,validApprovalWindow} from "../domain/ethics-review.js";
export const ethicsRouter=Router();
const objectId=z.string().regex(/^[a-f0-9]{24}$/i);
const managers=["owner","admin","principal_investigator"];
const contributors=[...managers,"researcher"];
const orgId=(req:Request)=>req.membership!.organizationId;
const actorId=(req:Request)=>req.auth!.userId;
function role(roles:string[]){return(req:Request,res:Response,next:()=>void)=>{if(!req.membership||!roles.includes(req.membership.role)){res.status(403).json({error:{code:"FORBIDDEN",message:"Your organization role cannot perform this ethics review action."}});return;}next();};}
function invalid(res:Response,message:string){res.status(400).json({error:{code:"VALIDATION_ERROR",message}});}
function missing(res:Response){res.status(404).json({error:{code:"RESOURCE_NOT_FOUND",message:"The requested ethics review was not found in this organization."}});}
function pageOptions(req:Request){const page=Math.max(1,Math.min(10000,Number(req.query.page)||1));const limit=Math.max(1,Math.min(100,Number(req.query.limit)||20));return{page,limit,skip:(page-1)*limit};}
async function event(req:Request,review:any,eventType:"created"|"updated"|"submitted"|"assigned"|"decision"|"resubmitted"|"closed",fromStatus:string|null,toStatus:string,rationale="",metadata:Record<string,unknown>={}){await EthicsReviewEvent.create({organizationId:orgId(req),reviewId:review._id,actorId:actorId(req),eventType,fromStatus,toStatus,rationale,metadata});}
async function loadReview(req:Request){return EthicsReview.findOne({_id:req.params.reviewId,organizationId:orgId(req)});}
const createBody=z.object({
 projectId:objectId,studyId:objectId,protocolId:objectId,
 submissionCode:z.string().trim().min(3).max(40).regex(/^[a-z0-9-]+$/i),
 title:z.string().trim().min(3).max(180),
 summary:z.string().trim().min(20).max(4000),
 reviewType:z.enum(["initial","amendment","continuing_review","closure"]),
 riskLevel:z.enum(["not_assessed","minimal","greater_than_minimal"]).default("not_assessed"),
 consentRequired:z.boolean().default(false),
 dataProtectionStatus:z.enum(["pending","complete","not_applicable"]).default("pending")
}).strict();
ethicsRouter.use("/organizations/:organizationId",requireAuth,requireOrganizationRole());
ethicsRouter.get("/organizations/:organizationId/reviews",async(req,res)=>{
 const {page,limit,skip}=pageOptions(req);const filter:any={organizationId:orgId(req)};
 if(typeof req.query.status==="string")filter.status=req.query.status;
 if(typeof req.query.reviewType==="string")filter.reviewType=req.query.reviewType;
 if(typeof req.query.studyId==="string"){if(!objectId.safeParse(req.query.studyId).success){invalid(res,"Provide a valid study ID.");return;}filter.studyId=req.query.studyId;}
 const [items,total]=await Promise.all([EthicsReview.find(filter).populate("projectId","name code").populate("studyId","title code").populate("protocolId","title version status").populate("submittedBy","name email").populate("reviewerId","name email").sort({updatedAt:-1}).skip(skip).limit(limit).lean(),EthicsReview.countDocuments(filter)]);
 res.json({items,page,limit,total,pages:Math.ceil(total/limit)});
});
ethicsRouter.post("/organizations/:organizationId/reviews",role(contributors),async(req,res)=>{
 const parsed=createBody.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid project, study, protocol and ethics submission summary.");return;}
 const {projectId,studyId,protocolId}=parsed.data;
 const [project,study,protocol]=await Promise.all([
  ResearchProject.findOne({_id:projectId,organizationId:orgId(req)}).select("_id"),
  ResearchStudy.findOne({_id:studyId,projectId,organizationId:orgId(req)}).select("_id"),
  ResearchProtocol.findOne({_id:protocolId,studyId,projectId,organizationId:orgId(req),status:{$ne:"retired"}}).select("_id version status")
 ]);
 if(!project||!study||!protocol){invalid(res,"Project, study and non-retired protocol must exist and belong to one another in this organization.");return;}
 try{
  const review=await EthicsReview.create({...parsed.data,submissionCode:parsed.data.submissionCode.toUpperCase(),organizationId:orgId(req),submittedBy:actorId(req),protocolVersion:protocol.version});
  await event(req,review,"created",null,"draft");
  res.status(201).json({review});
 }catch(error:any){if(error?.code===11000){res.status(409).json({error:{code:"SUBMISSION_CODE_IN_USE",message:"Submission code already exists in this organization."}});return;}throw error;}
});

const updateBody=z.object({
 title:z.string().trim().min(3).max(180).optional(),
 summary:z.string().trim().min(20).max(4000).optional(),
 riskLevel:z.enum(["not_assessed","minimal","greater_than_minimal"]).optional(),
 consentRequired:z.boolean().optional(),
 dataProtectionStatus:z.enum(["pending","complete","not_applicable"]).optional()
}).strict().refine(value=>Object.keys(value).length>0);
ethicsRouter.patch("/organizations/:organizationId/reviews/:reviewId",async(req,res)=>{
 const parsed=updateBody.safeParse(req.body);if(!parsed.success){invalid(res,"Provide at least one valid submission field.");return;}
 const review=await loadReview(req);if(!review){missing(res);return;}
 if(String(review.submittedBy)!==actorId(req)){res.status(403).json({error:{code:"FORBIDDEN",message:"Only the submission author can amend this draft."}});return;}
 if(!["draft","changes_requested"].includes(review.status)){res.status(409).json({error:{code:"SUBMISSION_LOCKED",message:"Only draft or changes-requested submissions can be amended."}});return;}
 const from=review.status;Object.assign(review,parsed.data);await review.save();
 await event(req,review,"updated",from,review.status,"",{changedFields:Object.keys(parsed.data)});
 res.json({review});
});

ethicsRouter.post("/organizations/:organizationId/reviews/:reviewId/submit",async(req,res)=>{
 const review=await loadReview(req);if(!review){missing(res);return;}
 if(String(review.submittedBy)!==actorId(req)&&!managers.includes(req.membership!.role)){res.status(403).json({error:{code:"FORBIDDEN",message:"Only the submitter or a research manager can submit this review."}});return;}
 const next=review.status==="changes_requested"?"submitted":"submitted";
 if(!canTransitionEthicsReview(review.status,next)){res.status(409).json({error:{code:"INVALID_TRANSITION",message:"Only draft or changes-requested submissions can be submitted."}});return;}
 const from=review.status;review.status="submitted";review.submittedAt=new Date();review.reviewerId=null;await review.save();
 await event(req,review,from==="changes_requested"?"resubmitted":"submitted",from,"submitted");
 res.json({review});
});
ethicsRouter.patch("/organizations/:organizationId/reviews/:reviewId/assign",role(managers),async(req,res)=>{
 const parsed=z.object({reviewerId:objectId}).strict().safeParse(req.body);if(!parsed.success){invalid(res,"Provide a valid reviewer membership user ID.");return;}
 const review=await loadReview(req);if(!review){missing(res);return;}
 if(!["submitted","under_review"].includes(review.status)){res.status(409).json({error:{code:"INVALID_TRANSITION",message:"Only submitted or under-review requests can be assigned."}});return;}
 if(parsed.data.reviewerId===String(review.submittedBy)){res.status(409).json({error:{code:"SELF_REVIEW_BLOCKED",message:"The submission author cannot review their own ethics submission."}});return;}
 const reviewer=await Membership.findOne({organizationId:orgId(req),userId:parsed.data.reviewerId,status:"active",role:{$in:managers}}).select("_id");
 if(!reviewer){invalid(res,"Reviewer must be an active organization owner, admin or principal investigator.");return;}
 const from=review.status;review.reviewerId=parsed.data.reviewerId;review.status="under_review";await review.save();
 await event(req,review,"assigned",from,"under_review","",{reviewerId:parsed.data.reviewerId});
 res.json({review});
});
const decisionBody=z.object({
 decision:z.enum(["approved","rejected","changes_requested"]),
 rationale:z.string().trim().min(10).max(4000),
 approvalReference:z.string().trim().max(120).optional(),
 expiresAt:z.coerce.date().optional(),
 nextReviewAt:z.coerce.date().nullable().optional()
}).strict();
ethicsRouter.post("/organizations/:organizationId/reviews/:reviewId/decision",role(managers),async(req,res)=>{
 const parsed=decisionBody.safeParse(req.body);if(!parsed.success){invalid(res,"Provide a supported decision and a rationale of at least 10 characters.");return;}
 const review=await loadReview(req);if(!review){missing(res);return;}
 if(review.status!=="under_review"||!canTransitionEthicsReview(review.status,parsed.data.decision)){res.status(409).json({error:{code:"INVALID_TRANSITION",message:"Only an under-review submission can receive a decision."}});return;}
 if(String(review.submittedBy)===actorId(req)){res.status(403).json({error:{code:"SELF_REVIEW_BLOCKED",message:"Submission authors cannot decide their own ethics review."}});return;}
 if(review.reviewerId&&String(review.reviewerId)!==actorId(req)){res.status(403).json({error:{code:"REVIEWER_ASSIGNMENT_REQUIRED",message:"Only the assigned reviewer can record this decision."}});return;}
 if(parsed.data.decision==="approved"){
  if(!parsed.data.expiresAt||!validApprovalWindow(parsed.data.expiresAt,parsed.data.nextReviewAt??null)){invalid(res,"Approval requires a future expiry date and an optional continuing-review date no later than expiry.");return;}
  review.approvedAt=new Date();review.expiresAt=parsed.data.expiresAt;review.nextReviewAt=parsed.data.nextReviewAt??null;review.approvalReference=parsed.data.approvalReference??"";
 }else{
  review.approvedAt=null;review.expiresAt=null;review.nextReviewAt=null;review.approvalReference="";
 }
 const from=review.status;review.status=parsed.data.decision;review.decidedBy=actorId(req);review.decidedAt=new Date();review.decisionRationale=parsed.data.rationale;await review.save();
 await event(req,review,"decision",from,review.status,parsed.data.rationale,{approvalReference:review.approvalReference,expiresAt:review.expiresAt,nextReviewAt:review.nextReviewAt});
 res.json({review});
});
ethicsRouter.post("/organizations/:organizationId/reviews/:reviewId/close",role(managers),async(req,res)=>{
 const review=await loadReview(req);if(!review){missing(res);return;}
 if(!canTransitionEthicsReview(review.status,"closed")){res.status(409).json({error:{code:"INVALID_TRANSITION",message:"Only approved or rejected ethics reviews can be closed."}});return;}
 const from=review.status;review.status="closed";await review.save();await event(req,review,"closed",from,"closed");res.json({review});
});
ethicsRouter.get("/organizations/:organizationId/reviews/:reviewId/events",async(req,res)=>{
 const review=await loadReview(req);if(!review){missing(res);return;}
 const items=await EthicsReviewEvent.find({organizationId:orgId(req),reviewId:review._id}).populate("actorId","name email").sort({createdAt:-1}).limit(100).lean();
 res.json({items});
});
