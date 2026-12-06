import {Router} from "express";
import {randomBytes} from "node:crypto";
import {z} from "zod";
import {Membership,Organization,Session,User} from "../models/index.js";
import {createAccessToken,digestToken,hashPassword,newRefreshToken,verifyPassword} from "../security/tokens.js";
import {env} from "../config/env.js";
import {requireAuth,requireOrganizationRole} from "../middleware/auth.js";

export const authRouter=Router();
const credentials=z.object({email:z.string().email().max(254),password:z.string().min(12).max(128)});
const roles=["admin","principal_investigator","researcher","data_steward","viewer"] as const;
const cookieOptions={httpOnly:true,secure:env.NODE_ENV==="production",sameSite:"strict" as const,path:"/api/v1/auth",maxAge:env.REFRESH_TOKEN_TTL_DAYS*86400000};
const setCookie=(res:import("express").Response,token:string)=>res.cookie("researchops_refresh",token,cookieOptions);
const clearCookie=(res:import("express").Response)=>res.clearCookie("researchops_refresh",{httpOnly:true,secure:env.NODE_ENV==="production",sameSite:"strict",path:"/api/v1/auth"});
const slug=(value:string)=>value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,65);
async function issueSession(req:import("express").Request,res:import("express").Response,userId:string){
 const refresh=newRefreshToken();
 const session=await Session.create({userId,refreshTokenHash:digestToken(refresh),expiresAt:new Date(Date.now()+env.REFRESH_TOKEN_TTL_DAYS*86400000),userAgent:req.get("user-agent")?.slice(0,500),ipAddress:req.ip});
 setCookie(res,refresh);
 return {accessToken:createAccessToken(userId,String(session._id)),expiresIn:env.ACCESS_TOKEN_TTL_SECONDS};
}
authRouter.post("/register",async(req,res)=>{
 const schema=credentials.extend({name:z.string().trim().min(2).max(120),organizationName:z.string().trim().min(2).max(120)});
 const parsed=schema.safeParse(req.body);
 if(!parsed.success){res.status(400).json({error:{code:"VALIDATION_ERROR",message:"Provide a valid name, email, password (at least 12 characters), and organization name."}});return;}
 const email=parsed.data.email.toLowerCase();
 if(await User.exists({email})){res.status(409).json({error:{code:"EMAIL_IN_USE",message:"An account with this email already exists."}});return;}
 const password=await hashPassword(parsed.data.password);
 let user:any=null;
 try{
  user=await User.create({email,name:parsed.data.name,passwordHash:password.hash,passwordSalt:password.salt});
  const organization=await Organization.create({name:parsed.data.organizationName,slug:`${slug(parsed.data.organizationName)||"research-group"}-${String(user._id).slice(-6)}`,createdBy:user._id});
  await Membership.create({organizationId:organization._id,userId:user._id,role:"owner"});
  const session=await issueSession(req,res,String(user._id));
  res.status(201).json({...session,user:{id:String(user._id),name:user.name,email:user.email},organization:{id:String(organization._id),name:organization.name,role:"owner"}});
 }catch(error){
  if(user){await Membership.deleteMany({userId:user._id});await Organization.deleteMany({createdBy:user._id});await User.deleteOne({_id:user._id});}
  if(error&&typeof error==="object"&&"code" in error&&error.code===11000){res.status(409).json({error:{code:"ACCOUNT_CONFLICT",message:"An account or organization identifier already exists."}});return;}
  throw error;
 }
});
authRouter.post("/login",async(req,res)=>{
 const parsed=credentials.safeParse(req.body);
 if(!parsed.success){res.status(400).json({error:{code:"VALIDATION_ERROR",message:"Enter a valid email and password."}});return;}
 const user=await User.findOne({email:parsed.data.email.toLowerCase(),status:"active"}).select("+passwordHash +passwordSalt");
 if(!user||!(await verifyPassword(parsed.data.password,user.passwordSalt,user.passwordHash))){res.status(401).json({error:{code:"INVALID_CREDENTIALS",message:"Email or password is incorrect."}});return;}
 const session=await issueSession(req,res,String(user._id));
 res.json({...session,user:{id:String(user._id),name:user.name,email:user.email}});
});
authRouter.post("/refresh",async(req,res)=>{
 const old=req.cookies?.researchops_refresh as string|undefined;
 if(!old){res.status(401).json({error:{code:"SESSION_INVALID",message:"Sign in again to continue."}});return;}
 const next=newRefreshToken();
 const session=await Session.findOneAndUpdate({refreshTokenHash:digestToken(old),revokedAt:null,expiresAt:{$gt:new Date()}},{$set:{refreshTokenHash:digestToken(next),expiresAt:new Date(Date.now()+env.REFRESH_TOKEN_TTL_DAYS*86400000)}},{new:true});
 if(!session){clearCookie(res);res.status(401).json({error:{code:"SESSION_INVALID",message:"Session expired or already rotated. Sign in again."}});return;}
 setCookie(res,next);
 res.json({accessToken:createAccessToken(String(session.userId),String(session._id)),expiresIn:env.ACCESS_TOKEN_TTL_SECONDS});
});
authRouter.post("/logout",async(req,res)=>{
 const token=req.cookies?.researchops_refresh as string|undefined;
 if(token) await Session.updateOne({refreshTokenHash:digestToken(token),revokedAt:null},{$set:{revokedAt:new Date()}});
 clearCookie(res);res.status(204).end();
});
authRouter.post("/logout-all",requireAuth,async(req,res)=>{
 await Session.updateMany({userId:req.auth!.userId,revokedAt:null},{$set:{revokedAt:new Date()}});
 clearCookie(res);res.status(204).end();
});
authRouter.get("/me",requireAuth,async(req,res)=>{
 const user=await User.findById(req.auth!.userId).select("name email");
 const memberships=await Membership.find({userId:req.auth!.userId,status:"active"}).populate("organizationId","name slug").lean();
 res.json({user:{id:String(user!._id),name:user!.name,email:user!.email},organizations:memberships.map((m:any)=>({id:String(m.organizationId._id),name:m.organizationId.name,slug:m.organizationId.slug,role:m.role}))});
});
authRouter.post("/organizations",requireAuth,async(req,res)=>{
 const parsed=z.object({name:z.string().trim().min(2).max(120)}).safeParse(req.body);
 if(!parsed.success){res.status(400).json({error:{code:"VALIDATION_ERROR",message:"Organization name must be 2–120 characters."}});return;}
 const organization=await Organization.create({name:parsed.data.name,slug:`${slug(parsed.data.name)||"research-group"}-${randomBytes(4).toString("hex")}`,createdBy:req.auth!.userId});
 await Membership.create({organizationId:organization._id,userId:req.auth!.userId,role:"owner"});
 res.status(201).json({organization:{id:String(organization._id),name:organization.name,slug:organization.slug,role:"owner"}});
});
authRouter.get("/organizations/:organizationId/members",requireAuth,requireOrganizationRole(),async(req,res)=>{
 const members=await Membership.find({organizationId:req.membership!.organizationId,status:"active"}).populate("userId","name email").lean();
 res.json({members:members.map((m:any)=>({userId:String(m.userId._id),name:m.userId.name,email:m.userId.email,role:m.role}))});
});
authRouter.patch("/organizations/:organizationId/members/:userId/role",requireAuth,requireOrganizationRole("owner","admin"),async(req,res)=>{
 const parsed=z.object({role:z.enum(roles)}).safeParse(req.body);
 if(!parsed.success){res.status(400).json({error:{code:"VALIDATION_ERROR",message:"Choose a supported organization role."}});return;}
 const target=await Membership.findOne({organizationId:req.membership!.organizationId,userId:req.params.userId,status:"active"});
 if(!target){res.status(404).json({error:{code:"MEMBER_NOT_FOUND",message:"Member not found."}});return;}
 if(target.role==="owner"){res.status(409).json({error:{code:"OWNER_PROTECTED",message:"Owner role cannot be changed through member administration."}});return;}
 if(req.membership!.role==="admin"&&parsed.data.role==="admin"){res.status(403).json({error:{code:"FORBIDDEN",message:"Only an owner can assign administrator access."}});return;}
 target.role=parsed.data.role;await target.save();
 res.json({member:{userId:String(target.userId),role:target.role}});
});
