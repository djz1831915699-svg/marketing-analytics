import { getDb } from "../../../db";
import { responses } from "../../../db/schema";
import { assignment,cookie,json,participant,participantCookie,sameOrigin,sign,uniform } from "../../../lib/server";
import { VERSION,STORES } from "../../../lib/survey";
export async function GET(request:Request){try{const row=await participant(request,new URL(request.url).searchParams.get("mode")==="pretest"?"pretest":"live");return json({session:row?assignment(row):null});}catch{return json({error:"暫時無法連線，請稍後再試。"},503);}}
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:"請從問卷頁面開始。"},403);
 try{
  const b=await request.json() as Record<string,unknown>;
  if(b.consent!==true||b.adult!==true||b.hongKong!==true||b.priorVisit!==true||b.website)return json({error:"請先確認參與同意及填答資格。"},400);
  const mode=b.mode==="pretest"?"pretest":"live";
  const existing=await participant(request,mode);
  if(existing)return json({session:assignment(existing)});
  const now=new Date().toISOString();
  const gender=typeof b.gender==="string"&&["Female","Male","Other","Prefer not to say"].includes(b.gender)?b.gender:null;
  const row={id:"r_"+crypto.randomUUID(),version:VERSION,mode:b.mode==="pretest"?"pretest":"live",store:typeof b.store==="string"&&Object.hasOwn(STORES,b.store)?b.store:"OPEN",group:uniform(8)+1,meal:uniform(3),createdAt:now,gender};
  await getDb().insert(responses).values(row);
  return json({session:{...row,submittedAt:null,receipt:null}},201,{"Set-Cookie":cookie(request,participantCookie(mode),await sign(row.id),60*60*24*30)});
 }catch{return json({error:"暫時未能開始問卷。請保留本頁並重試。"},503);}
}
