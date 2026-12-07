import {createHmac,randomBytes,timingSafeEqual,createHash,scrypt as scryptCallback} from "node:crypto";
import {promisify} from "node:util";
import {env} from "../config/env.js";
const scrypt=promisify(scryptCallback);
export async function hashPassword(password:string):Promise<{salt:string;hash:string}>{
 const salt=randomBytes(16).toString("hex");
 const hash=await scrypt(password,salt,64) as Buffer;
 return {salt,hash:hash.toString("hex")};
}
export async function verifyPassword(password:string,salt:string,expected:string):Promise<boolean>{
 const actual=await scrypt(password,salt,64) as Buffer;
 const wanted=Buffer.from(expected,"hex");
 return wanted.length===actual.length && timingSafeEqual(actual,wanted);
}
export function createAccessToken(userId:string,sessionId:string):string{
 const now=Math.floor(Date.now()/1000);
 const header=Buffer.from(JSON.stringify({alg:"HS256",typ:"JWT"})).toString("base64url");
 const payload=Buffer.from(JSON.stringify({sub:userId,sid:sessionId,iat:now,exp:now+env.ACCESS_TOKEN_TTL_SECONDS})).toString("base64url");
 const content=`${header}.${payload}`;
 return `${content}.${createHmac("sha256",env.JWT_SECRET).update(content).digest("base64url")}`;
}
export function verifyAccessToken(token:string):{userId:string;sessionId:string}|null{
 try{
  const parts=token.split(".");
  if(parts.length!==3) return null;
  const [header,payload,signature]=parts;
  if(!header||!payload||!signature) return null;
  const decodedHeader=Buffer.from(header,"base64url");
  const decodedPayload=Buffer.from(payload,"base64url");
  if(decodedHeader.toString("base64url")!==header||decodedPayload.toString("base64url")!==payload) return null;
  const h=JSON.parse(decodedHeader.toString()) as {alg?:string;typ?:string};
  if(h.alg!=="HS256"||h.typ!=="JWT") return null;
  const content=`${header}.${payload}`;
  const expected=createHmac("sha256",env.JWT_SECRET).update(content).digest();
  const expectedEncoded=expected.toString("base64url");
  if(!/^[A-Za-z0-9_-]{43}$/.test(signature)||signature!==expectedEncoded) return null;
  const actual=Buffer.from(signature,"base64url");
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected)) return null;
  const p=JSON.parse(decodedPayload.toString()) as {sub?:string;sid?:string;exp?:number};
  if(!p.sub||!p.sid||!p.exp||p.exp<=Math.floor(Date.now()/1000)) return null;
  return {userId:p.sub,sessionId:p.sid};
 }catch{return null;}
}
export const newRefreshToken=()=>randomBytes(48).toString("base64url");
export const digestToken=(token:string)=>createHash("sha256").update(token).digest("hex");
