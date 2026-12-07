import type {Request,Response,NextFunction} from "express";
import {Membership,Session,User} from "../models/index.js";
import {verifyAccessToken} from "../security/tokens.js";
declare global {
 namespace Express {
  interface Request {
   auth?:{userId:string;sessionId:string};
   membership?:{organizationId:string;userId:string;role:string};
  }
 }
}
export function extractBearerToken(header:string|undefined):string|undefined{return header?.replace(/^Bearer\s+/i,"");}
export async function requireAuth(req:Request,res:Response,next:NextFunction):Promise<void>{
 const token=extractBearerToken(req.header("authorization"));
 const claims=token?verifyAccessToken(token):null;
 if(!claims){res.status(401).json({error:{code:"UNAUTHENTICATED",message:"Sign in to continue."}});return;}
 const [session,user]=await Promise.all([
  Session.findOne({_id:claims.sessionId,userId:claims.userId,revokedAt:null,expiresAt:{$gt:new Date()}}),
  User.findOne({_id:claims.userId,status:"active"})
 ]);
 if(!session||!user){res.status(401).json({error:{code:"SESSION_INVALID",message:"Your session is no longer active."}});return;}
 req.auth={userId:claims.userId,sessionId:claims.sessionId};
 next();
}
export function requireOrganizationRole(...roles:string[]){
 return async(req:Request,res:Response,next:NextFunction):Promise<void>=>{
  const organizationId=req.params.organizationId;
  if(!req.auth||!organizationId){res.status(401).json({error:{code:"UNAUTHENTICATED",message:"Sign in to continue."}});return;}
  const membership=await Membership.findOne({organizationId,userId:req.auth.userId,status:"active"}).lean() as {organizationId:unknown;userId:unknown;role:string}|null;
  if(!membership){res.status(404).json({error:{code:"ORGANIZATION_NOT_FOUND",message:"Organization not found."}});return;}
  if(roles.length&&!roles.includes(membership.role)){res.status(403).json({error:{code:"FORBIDDEN",message:"You do not have permission to perform this action."}});return;}
  req.membership={organizationId:String(membership.organizationId),userId:String(membership.userId),role:membership.role};
  next();
 };
}
