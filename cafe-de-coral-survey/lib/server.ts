import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { responses } from "../db/schema";
const secrets = () => env as unknown as {SESSION_SECRET?:string;ADMIN_PASSWORD?:string};
const encoder=new TextEncoder();
async function key(){const secret=secrets().SESSION_SECRET;if(!secret)throw new Error("Survey configuration unavailable");return crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
function b64(bytes:Uint8Array){let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");}
function unb64(s:string){const a=atob(s.replaceAll("-","+").replaceAll("_","/"));return Uint8Array.from(a,c=>c.charCodeAt(0));}
export async function sign(value:string){const sig=await crypto.subtle.sign("HMAC",await key(),encoder.encode(value));return value+"."+b64(new Uint8Array(sig));}
export async function verify(token:string|undefined){if(!token||token.length>300)return null;const p=token.lastIndexOf(".");if(p<1)return null;try{const valid=await crypto.subtle.verify("HMAC",await key(),unb64(token.slice(p+1)),encoder.encode(token.slice(0,p)));return valid?token.slice(0,p):null;}catch{return null;}}
export function cookieValue(request:Request,name:string){return request.headers.get("cookie")?.split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="))?.slice(name.length+1);}
export function cookie(request:Request,name:string,value:string,age:number){return name+"="+value+"; Path=/; HttpOnly; SameSite=Lax; Max-Age="+age+(new URL(request.url).protocol==="https:"?"; Secure":"");}
export function json(data:unknown,status=200,headers:Record<string,string>={}){return Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...headers}});}
export function sameOrigin(request:Request){const origin=request.headers.get("origin");return !!origin && origin===new URL(request.url).origin;}
export function participantCookie(mode:string){return mode==="pretest"?"cdc_participant_pretest":"cdc_participant";}
export async function participant(request:Request,mode="live"){const id=await verify(cookieValue(request,participantCookie(mode)));if(!id||!/^r_[a-f0-9-]{36}$/.test(id))return null;const row=await getDb().select().from(responses).where(eq(responses.id,id)).get();return row?.mode===mode?row:null;}
export async function admin(request:Request){const v=await verify(cookieValue(request,"cdc_researcher"));if(!v?.startsWith("admin:"))return false;const expires=Number(v.slice(6));return Number.isFinite(expires)&&expires>Date.now()&&expires<Date.now()+3_700_000;}
export function uniform(n:number){const limit=0x100000000-(0x100000000%n);let v;do{v=crypto.getRandomValues(new Uint32Array(1))[0];}while(v>=limit);return v%n;}
export async function checkPassword(value:unknown){const stored=secrets().ADMIN_PASSWORD;if(!stored||typeof value!=="string"||value.length>200)return false;const a=new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(stored)));const b=new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(value)));let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;}
export function assignment(row:typeof responses.$inferSelect){return {id:row.id,group:row.group,meal:row.meal,mode:row.mode,store:row.store,createdAt:row.createdAt,submittedAt:row.submittedAt,receipt:row.receipt};}
