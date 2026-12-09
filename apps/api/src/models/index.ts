import mongoose,{Schema} from "mongoose";
const userSchema=new Schema({
 email:{type:String,required:true,unique:true,lowercase:true,trim:true,maxlength:254},
 name:{type:String,required:true,trim:true,maxlength:120},
 passwordHash:{type:String,required:true,select:false},
 passwordSalt:{type:String,required:true,select:false},
 status:{type:String,enum:["active","disabled"],default:"active",index:true}
},{timestamps:true});
const organizationSchema=new Schema({
 name:{type:String,required:true,trim:true,maxlength:120},
 slug:{type:String,required:true,lowercase:true,trim:true,unique:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
const membershipSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 userId:{type:Schema.Types.ObjectId,ref:"User",required:true,index:true},
 role:{type:String,enum:["owner","admin","principal_investigator","researcher","data_steward","viewer"],required:true},
 status:{type:String,enum:["active","suspended"],default:"active"}
},{timestamps:true});
membershipSchema.index({organizationId:1,userId:1},{unique:true});
const sessionSchema=new Schema({
 userId:{type:Schema.Types.ObjectId,ref:"User",required:true,index:true},
 refreshTokenHash:{type:String,required:true,unique:true,select:false},
 expiresAt:{type:Date,required:true,index:{expires:0}},
 revokedAt:{type:Date,default:null},
 userAgent:{type:String,maxlength:500},
 ipAddress:{type:String,maxlength:80}
},{timestamps:true});
const projectSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 name:{type:String,required:true,trim:true,maxlength:160},
 code:{type:String,required:true,trim:true,uppercase:true,maxlength:32},
 description:{type:String,trim:true,maxlength:4000,default:""},
 status:{type:String,enum:["draft","active","on_hold","completed","archived"],default:"draft",index:true},
 ownerId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
projectSchema.index({organizationId:1,code:1},{unique:true});
projectSchema.index({organizationId:1,status:1,updatedAt:-1});
const studySchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 projectId:{type:Schema.Types.ObjectId,ref:"ResearchProject",required:true,index:true},
 title:{type:String,required:true,trim:true,maxlength:180},
 code:{type:String,required:true,trim:true,uppercase:true,maxlength:32},
 objective:{type:String,trim:true,maxlength:4000,default:""},
 studyType:{type:String,enum:["observational","experimental","clinical","computational","qualitative","other"],default:"other"},
 status:{type:String,enum:["draft","planned","active","paused","completed","archived"],default:"draft",index:true},
 leadId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 startDate:{type:Date,default:null},
 endDate:{type:Date,default:null},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
studySchema.index({organizationId:1,projectId:1,code:1},{unique:true});
studySchema.index({organizationId:1,status:1,updatedAt:-1});
const protocolSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 projectId:{type:Schema.Types.ObjectId,ref:"ResearchProject",required:true,index:true},
 studyId:{type:Schema.Types.ObjectId,ref:"ResearchStudy",required:true,index:true},
 title:{type:String,required:true,trim:true,maxlength:180},
 version:{type:Number,required:true,min:1},
 summary:{type:String,trim:true,maxlength:5000,default:""},
 status:{type:String,enum:["draft","in_review","approved","retired"],default:"draft",index:true},
 authoredBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 reviewedBy:{type:Schema.Types.ObjectId,ref:"User",default:null},
 reviewedAt:{type:Date,default:null},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
protocolSchema.index({organizationId:1,studyId:1,version:1},{unique:true});
const milestoneSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 projectId:{type:Schema.Types.ObjectId,ref:"ResearchProject",required:true,index:true},
 studyId:{type:Schema.Types.ObjectId,ref:"ResearchStudy",default:null,index:true},
 title:{type:String,required:true,trim:true,maxlength:180},
 description:{type:String,trim:true,maxlength:3000,default:""},
 status:{type:String,enum:["planned","in_progress","blocked","completed","cancelled"],default:"planned",index:true},
 dueDate:{type:Date,default:null},
 assigneeId:{type:Schema.Types.ObjectId,ref:"User",default:null},
 completedAt:{type:Date,default:null},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
milestoneSchema.index({organizationId:1,projectId:1,status:1,dueDate:1});
const researchAuditSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 actorId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 entityType:{type:String,enum:["project","study","protocol","milestone","dataset","equipment","booking","knowledge","decision"],required:true},
 entityId:{type:Schema.Types.ObjectId,required:true},
 action:{type:String,enum:["created","updated","status_changed"],required:true},
 fromStatus:{type:String,default:null},
 toStatus:{type:String,default:null},
 metadata:{type:Schema.Types.Mixed,default:{}}
},{timestamps:{createdAt:true,updatedAt:false}});
researchAuditSchema.index({organizationId:1,createdAt:-1});

const datasetSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 title:{type:String,required:true,trim:true,maxlength:180},
 description:{type:String,trim:true,maxlength:4000,default:""},
 classification:{type:String,enum:["public","internal","confidential","restricted"],default:"internal",index:true},
 format:{type:String,required:true,trim:true,lowercase:true,maxlength:40},
 recordCount:{type:Number,min:0,default:null},
 sizeBytes:{type:Number,min:0,default:null},
 storageReference:{type:String,trim:true,maxlength:2048,default:null},
 ownerId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 status:{type:String,enum:["draft","available","archived"],default:"draft",index:true},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
datasetSchema.index({organizationId:1,status:1,classification:1,updatedAt:-1});
const equipmentSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 name:{type:String,required:true,trim:true,maxlength:160},
 assetCode:{type:String,required:true,trim:true,uppercase:true,maxlength:40},
 category:{type:String,required:true,trim:true,maxlength:80},
 description:{type:String,trim:true,maxlength:3000,default:""},
 location:{type:String,trim:true,maxlength:240,default:""},
 availabilityStatus:{type:String,enum:["available","maintenance","retired"],default:"available",index:true},
 bookingRevision:{type:Number,default:0,min:0},
 createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 updatedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true});
equipmentSchema.index({organizationId:1,assetCode:1},{unique:true});
equipmentSchema.index({organizationId:1,availabilityStatus:1,name:1});
const bookingSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 equipmentId:{type:Schema.Types.ObjectId,ref:"ResearchEquipment",required:true,index:true},
 requestedBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 startAt:{type:Date,required:true},
 endAt:{type:Date,required:true},
 purpose:{type:String,required:true,trim:true,minlength:10,maxlength:2000},
 status:{type:String,enum:["pending","approved","rejected","cancelled"],default:"pending",index:true},
 decidedBy:{type:Schema.Types.ObjectId,ref:"User",default:null},
 decidedAt:{type:Date,default:null},
 decisionReason:{type:String,trim:true,maxlength:1000,default:""}
},{timestamps:true});
bookingSchema.index({organizationId:1,equipmentId:1,status:1,startAt:1,endAt:1});
bookingSchema.index({organizationId:1,requestedBy:1,createdAt:-1});
const resourceApprovalSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 bookingId:{type:Schema.Types.ObjectId,ref:"EquipmentBooking",required:true,index:true},
 actorId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 decision:{type:String,enum:["approved","rejected"],required:true},
 reason:{type:String,trim:true,maxlength:1000,default:""}
},{timestamps:{createdAt:true,updatedAt:false}});
resourceApprovalSchema.index({organizationId:1,bookingId:1,createdAt:-1});


const ethicsReviewSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 projectId:{type:Schema.Types.ObjectId,ref:"ResearchProject",required:true,index:true},
 studyId:{type:Schema.Types.ObjectId,ref:"ResearchStudy",required:true,index:true},
 protocolId:{type:Schema.Types.ObjectId,ref:"ResearchProtocol",required:true,index:true},
 protocolVersion:{type:Number,required:true,min:1},
 submissionCode:{type:String,required:true,trim:true,uppercase:true,maxlength:40},
 title:{type:String,required:true,trim:true,maxlength:180},
 summary:{type:String,required:true,trim:true,minlength:20,maxlength:4000},
 reviewType:{type:String,enum:["initial","amendment","continuing_review","closure"],required:true},
 riskLevel:{type:String,enum:["not_assessed","minimal","greater_than_minimal"],required:true,default:"not_assessed"},
 consentRequired:{type:Boolean,required:true,default:false},
 dataProtectionStatus:{type:String,enum:["pending","complete","not_applicable"],required:true,default:"pending"},
 status:{type:String,enum:["draft","submitted","under_review","changes_requested","approved","rejected","closed"],default:"draft",index:true},
 submittedBy:{type:Schema.Types.ObjectId,ref:"User",required:true},
 submittedAt:{type:Date,default:null},
 reviewerId:{type:Schema.Types.ObjectId,ref:"User",default:null},
 decidedBy:{type:Schema.Types.ObjectId,ref:"User",default:null},
 decidedAt:{type:Date,default:null},
 decisionRationale:{type:String,trim:true,maxlength:4000,default:""},
 approvalReference:{type:String,trim:true,maxlength:120,default:""},
 approvedAt:{type:Date,default:null},
 expiresAt:{type:Date,default:null,index:true},
 nextReviewAt:{type:Date,default:null}
},{timestamps:true});
ethicsReviewSchema.index({organizationId:1,submissionCode:1},{unique:true});
ethicsReviewSchema.index({organizationId:1,status:1,createdAt:-1});
ethicsReviewSchema.index({organizationId:1,studyId:1,status:1});
const ethicsReviewEventSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 reviewId:{type:Schema.Types.ObjectId,ref:"EthicsReview",required:true,index:true},
 actorId:{type:Schema.Types.ObjectId,ref:"User",required:true},
 eventType:{type:String,enum:["created","updated","submitted","assigned","decision","resubmitted","closed"],required:true},
 fromStatus:{type:String,default:null},
 toStatus:{type:String,default:null},
 rationale:{type:String,trim:true,maxlength:4000,default:""},
 metadata:{type:Schema.Types.Mixed,default:{}}
},{timestamps:{createdAt:true,updatedAt:false}});
ethicsReviewEventSchema.index({organizationId:1,reviewId:1,createdAt:-1});

export const User = ((mongoose.models.User as mongoose.Model<any>|undefined) ?? mongoose.model<any>("User",userSchema)) as unknown as mongoose.Model<any>;
export const Organization = ((mongoose.models.Organization as mongoose.Model<any>|undefined) ?? mongoose.model<any>("Organization",organizationSchema)) as unknown as mongoose.Model<any>;
export const Membership = ((mongoose.models.Membership as mongoose.Model<any>|undefined) ?? mongoose.model<any>("Membership",membershipSchema)) as unknown as mongoose.Model<any>;
export const Session = ((mongoose.models.Session as mongoose.Model<any>|undefined) ?? mongoose.model<any>("Session",sessionSchema)) as unknown as mongoose.Model<any>;
export const ResearchProject = ((mongoose.models.ResearchProject as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchProject",projectSchema)) as unknown as mongoose.Model<any>;
export const ResearchStudy = ((mongoose.models.ResearchStudy as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchStudy",studySchema)) as unknown as mongoose.Model<any>;
export const ResearchProtocol = ((mongoose.models.ResearchProtocol as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchProtocol",protocolSchema)) as unknown as mongoose.Model<any>;
export const ResearchMilestone = ((mongoose.models.ResearchMilestone as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchMilestone",milestoneSchema)) as unknown as mongoose.Model<any>;
export const ResearchAuditEvent = ((mongoose.models.ResearchAuditEvent as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchAuditEvent",researchAuditSchema)) as unknown as mongoose.Model<any>;

export const ResearchDataset = ((mongoose.models.ResearchDataset as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchDataset",datasetSchema)) as unknown as mongoose.Model<any>;
export const ResearchEquipment = ((mongoose.models.ResearchEquipment as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchEquipment",equipmentSchema)) as unknown as mongoose.Model<any>;
export const EquipmentBooking = ((mongoose.models.EquipmentBooking as mongoose.Model<any>|undefined) ?? mongoose.model<any>("EquipmentBooking",bookingSchema)) as unknown as mongoose.Model<any>;
export const ResourceApproval = ((mongoose.models.ResourceApproval as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResourceApproval",resourceApprovalSchema)) as unknown as mongoose.Model<any>;

const knowledgeReferenceSchema=new Schema({label:{type:String,required:true,trim:true,maxlength:120},url:{type:String,required:true,trim:true,maxlength:2048}},{_id:false});
const knowledgeRecordSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 title:{type:String,required:true,trim:true,maxlength:180},
 summary:{type:String,required:true,trim:true,maxlength:2000},
 content:{type:String,required:true,trim:true,maxlength:20000},
 category:{type:String,enum:["methodology","finding","dataset_note","equipment_note","policy","meeting_note","other"],required:true,index:true},
 tags:{type:[{type:String,trim:true,lowercase:true,maxlength:40}],default:[]},
 projectId:{type:Schema.Types.ObjectId,ref:"ResearchProject",default:null,index:true},
 studyId:{type:Schema.Types.ObjectId,ref:"ResearchStudy",default:null,index:true},
 references:{type:[knowledgeReferenceSchema],default:[]},
 authorId:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:{createdAt:true,updatedAt:false}});
knowledgeRecordSchema.index({organizationId:1,category:1,createdAt:-1});
knowledgeRecordSchema.index({organizationId:1,tags:1,createdAt:-1});
knowledgeRecordSchema.index({title:"text",summary:"text",content:"text",tags:"text"},{weights:{title:5,summary:3,tags:2,content:1}});

const researchDecisionSchema=new Schema({
 organizationId:{type:Schema.Types.ObjectId,ref:"Organization",required:true,index:true},
 title:{type:String,required:true,trim:true,maxlength:180},
 decisionType:{type:String,enum:["methodology","data_access","resource_allocation","protocol","publication","governance","other"],required:true,index:true},
 outcome:{type:String,enum:["approved","rejected","deferred","recorded"],required:true,index:true},
 rationale:{type:String,required:true,trim:true,minlength:10,maxlength:4000},
 entityType:{type:String,enum:["project","study","protocol","milestone","dataset","equipment","booking"],default:null},
 entityId:{type:Schema.Types.ObjectId,default:null},
 projectId:{type:Schema.Types.ObjectId,ref:"ResearchProject",default:null,index:true},
 studyId:{type:Schema.Types.ObjectId,ref:"ResearchStudy",default:null,index:true},
 references:{type:[knowledgeReferenceSchema],default:[]},
 decidedBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:{createdAt:true,updatedAt:false}});
researchDecisionSchema.index({organizationId:1,outcome:1,createdAt:-1});
researchDecisionSchema.index({organizationId:1,decisionType:1,createdAt:-1});

export const ResearchKnowledgeRecord = ((mongoose.models.ResearchKnowledgeRecord as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchKnowledgeRecord",knowledgeRecordSchema)) as unknown as mongoose.Model<any>;
export const ResearchDecision = ((mongoose.models.ResearchDecision as mongoose.Model<any>|undefined) ?? mongoose.model<any>("ResearchDecision",researchDecisionSchema)) as unknown as mongoose.Model<any>;

export const EthicsReview = ((mongoose.models.EthicsReview as mongoose.Model<any>|undefined) ?? mongoose.model<any>("EthicsReview",ethicsReviewSchema)) as unknown as mongoose.Model<any>;
export const EthicsReviewEvent = ((mongoose.models.EthicsReviewEvent as mongoose.Model<any>|undefined) ?? mongoose.model<any>("EthicsReviewEvent",ethicsReviewEventSchema)) as unknown as mongoose.Model<any>;
