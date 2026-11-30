import { and,eq,isNotNull,asc } from "drizzle-orm";
import { getDb } from "../../../../db";
import { responses } from "../../../../db/schema";
import { admin,json } from "../../../../lib/server";
import { GROUPS,MEALS,QUESTIONS,VERSION } from "../../../../lib/survey";
const cell=(v:unknown)=>'"'+String(v??"").replaceAll('"','""')+'"';
export async function GET(request:Request){
 if(!await admin(request))return json({error:"Unauthorized"},401);
 const mode=new URL(request.url).searchParams.get("mode")==="pretest"?"pretest":"live";
 try{
  const records=await getDb().select().from(responses).where(and(eq(responses.mode,mode),isNotNull(responses.submittedAt))).orderBy(asc(responses.submittedAt)).all();
  const columns=["respondent_id","data_status","survey_version","mode","store_id","created_at_utc","submitted_at_utc","duration_seconds","quality_review_under_60s","customer_segment","gender",...QUESTIONS.slice(0,23).map(q=>q.key),"experiment_group","meal_card","food_improved","service_improved","menu_improved","scenario_price_hkd","scenario_wait_min","scenario_wait_max",...QUESTIONS.slice(23).map(q=>q.key),...QUESTIONS.filter(q=>q.section==="B").map(q=>q.key+"_not_applicable"),"receipt"];
  const lines=[columns.map(cell).join(",")];
  for(const r of records){const a=JSON.parse(r.answers||"{}");const [f,s,m]=GROUPS[r.group-1];const flat:Record<string,unknown>={...a,respondent_id:r.id,data_status:r.mode==="pretest"?"PRETEST_RESPONSE":"COLLECTED_RESPONSE",survey_version:VERSION,mode:r.mode,store_id:r.store,created_at_utc:r.createdAt,submitted_at_utc:r.submittedAt,duration_seconds:r.duration,quality_review_under_60s:r.duration!==null&&r.duration<60?1:0,customer_segment:r.segment,gender:r.gender,experiment_group:r.group,meal_card:MEALS[r.meal].en,food_improved:f,service_improved:s,menu_improved:m,scenario_price_hkd:48,scenario_wait_min:s?4:8,scenario_wait_max:s?8:12,receipt:r.receipt};
   for(const q of QUESTIONS.filter(q=>q.section==="B")){flat[q.key+"_not_applicable"]=a[q.key]==="NA"?1:0;if(a[q.key]==="NA")flat[q.key]="";}
   lines.push(columns.map(c=>cell(flat[c])).join(","));
  }
  return new Response("\uFEFF"+lines.join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="CDC_'+mode+'_'+new Date().toISOString().slice(0,10)+'.csv"',"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 }catch{return json({error:"暫時未能匯出資料。"},503);}
}
