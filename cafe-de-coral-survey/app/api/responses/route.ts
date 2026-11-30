import { and,eq,isNull } from "drizzle-orm";
import { getDb } from "../../../db";
import { responses } from "../../../db/schema";
import { json,participant,sameOrigin } from "../../../lib/server";
import { segment,validateAnswers } from "../../../lib/survey";
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:"請從問卷頁面提交。"},403);
 if(Number(request.headers.get("content-length")||0)>20_000)return json({error:"提交內容過大。"},413);
 try{
  const input=await request.json() as Record<string,unknown>;
  const row=await participant(request,input.mode==="pretest"?"pretest":"live");
  if(!row)return json({error:"填答連線已過期，請重新開始。",code:"SESSION_EXPIRED"},401);
  if(row.submittedAt)return json({receipt:row.receipt,submittedAt:row.submittedAt,alreadySubmitted:true});
  const result=validateAnswers(input.answers);
  if(!result.answers)return json({error:"請完成所有題目。",questions:result.errors},400);
  const now=new Date().toISOString();const receipt="CDC-"+row.id.slice(-8).toUpperCase();
  const updated=await getDb().update(responses).set({answers:JSON.stringify(result.answers),submittedAt:now,segment:segment(result.answers),duration:Math.max(0,Math.round((Date.now()-Date.parse(row.createdAt))/1000)),receipt}).where(and(eq(responses.id,row.id),isNull(responses.submittedAt))).returning();
  return json({receipt,submittedAt:updated[0]?.submittedAt||now});
 }catch{return json({error:"暫時未能提交，答案已保留在此裝置。請稍後重試。"},503);}
}
