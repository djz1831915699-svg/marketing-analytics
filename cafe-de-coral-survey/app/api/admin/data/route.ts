import { and,eq,isNotNull,desc,sql } from "drizzle-orm";
import { getDb } from "../../../../db";
import { responses } from "../../../../db/schema";
import { admin,json } from "../../../../lib/server";
export async function GET(request:Request){
 if(!await admin(request))return json({error:"請先登入研究者頁面。"},401);
 try{
  const mode=new URL(request.url).searchParams.get("mode")==="pretest"?"pretest":"live";
  const db=getDb();
  const total=await db.select({count:sql<number>`count(*)`}).from(responses).where(eq(responses.mode,mode)).get();
  const groups=await db.select({group:responses.group,count:sql<number>`count(*)`,duration:sql<number>`avg(duration_seconds)`}).from(responses).where(and(eq(responses.mode,mode),isNotNull(responses.submittedAt))).groupBy(responses.group);
  const segments=await db.select({segment:responses.segment,count:sql<number>`count(*)`,intention:sql<number>`avg(cast(json_extract(answers_json, '$.Q21_future_choice_intention') as real))`}).from(responses).where(and(eq(responses.mode,mode),isNotNull(responses.submittedAt))).groupBy(responses.segment);
  const recent=await db.select({receipt:responses.receipt,submittedAt:responses.submittedAt,store:responses.store,group:responses.group,segment:responses.segment,duration:responses.duration}).from(responses).where(and(eq(responses.mode,mode),isNotNull(responses.submittedAt))).orderBy(desc(responses.submittedAt)).limit(20);
  return json({mode,started:total?.count||0,completed:groups.reduce((s,g)=>s+g.count,0),groups,segments,recent});
 }catch{return json({error:"暫時未能讀取回收資料。"},503);}
}
