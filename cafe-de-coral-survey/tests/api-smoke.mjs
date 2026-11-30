import assert from "node:assert/strict";
import fs from "node:fs";
import { Miniflare } from "miniflare";
// All fixture responses live in an ephemeral local database.
const mf=new Miniflare({modules:[{type:"ESModule",path:"dist/server/index.js"},...fs.readdirSync("dist/server",{recursive:true}).filter(p=>/\.m?js$/.test(p)&&p!=="index.js").map(p=>({type:"ESModule",path:"dist/server/"+p}))],compatibilityDate:"2026-05-15",compatibilityFlags:["nodejs_compat"],d1Databases:["DB"],bindings:{SESSION_SECRET:"isolated-local-qa-secret-32-characters",ADMIN_PASSWORD:"isolated-local-qa-password"}});
try{
 const db=await mf.getD1Database("DB");
 for(const file of fs.readdirSync("drizzle").filter(x=>x.endsWith(".sql")).sort()){await db.exec(fs.readFileSync("drizzle/"+file,"utf8").replaceAll("\n"," "));}
 const origin="https://survey.example";let cookies={};
 async function call(path,body,overrides={}){
  const res=await mf.dispatchFetch(origin+path,{method:body===undefined?"GET":"POST",headers:{Origin:origin,"Content-Type":"application/json",Cookie:Object.entries(cookies).map(([k,v])=>k+"="+v).join("; "),...overrides},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const c=res.headers.get("set-cookie");if(c){const [k,...v]=c.split(";")[0].split("=");cookies[k]=v.join("=");}
  const text=await res.text();let value;try{value=JSON.parse(text);}catch{value=text;}return {status:res.status,value};
 }
 assert.equal((await call("/api/admin/export")).status,401);
 assert.equal((await call("/api/session",{consent:true})).status,400);
 const start={consent:true,adult:true,hongKong:true,priorVisit:true,mode:"pretest",store:"S02"};
 const first=await call("/api/session",start);assert.equal(first.status,201,JSON.stringify(first.value));assert.equal(first.value.session.mode,"pretest");assert.equal(first.value.session.store,"S02");const assigned=first.value.session;
 assert.equal((await call("/api/session",start)).value.session.id,assigned.id);
 assert.equal((await call("/api/session?mode=pretest")).value.session.group,assigned.group);
 assert.equal((await call("/api/session")).value.session,null,"pretest session must not become a live session");
 assert.equal((await call("/api/responses",{mode:"pretest",answers:{}})).status,400);
 const questions=JSON.parse(fs.readFileSync("lib/survey.json","utf8"));assert.equal(questions.length,30);
 const answers=Object.fromEntries(questions.map(q=>[q.key,q.type==="rating"?4:q.options[0][0]]));answers.Q9_taste_consistency="NA";answers.Q5_choice_share_change="Decreased slightly";
 assert.equal((await call("/api/responses",{mode:"pretest",answers:{...answers,Q21_future_choice_intention:8}})).status,400);
 const done=await call("/api/responses",{mode:"pretest",answers,experiment_group:99});assert.equal(done.status,200,JSON.stringify(done.value));assert.match(done.value.receipt,/^CDC-/);
 const duplicate=await call("/api/responses",{mode:"pretest",answers});assert.equal(duplicate.value.receipt,done.value.receipt);assert.equal(duplicate.value.alreadySubmitted,true);
 assert.equal((await call("/api/admin/login",{password:"incorrect"})).status,401);
 assert.equal((await call("/api/admin/login",{password:"isolated-local-qa-password"})).status,200);
 const stats=await call("/api/admin/data?mode=pretest");assert.equal(stats.status,200,JSON.stringify(stats.value));assert.equal(stats.value.completed,1);assert.equal(stats.value.groups[0].group,assigned.group);assert.equal(stats.value.segments[0].segment,"Declining");
 assert.equal((await call("/api/admin/data")).value.completed,0);
 const csv=await call("/api/admin/export?mode=pretest");assert.equal(csv.status,200);assert.match(csv.value,/Q30_lunch_budget/);assert.match(csv.value,/Q9_taste_consistency_not_applicable/);assert.equal(csv.value.trim().split("\r\n").length,2);
 const count=await db.prepare("SELECT count(*) AS n FROM survey_responses WHERE submitted_at IS NOT NULL").first();assert.equal(count.n,1);
 assert.equal((await call("/api/session",start,{Origin:"https://another.example"})).status,403);
 const saved={...cookies};cookies={cdc_participant_pretest:"tampered.invalid"};assert.equal((await call("/api/session?mode=pretest")).value.session,null);cookies=saved;
 console.log("PASS: anonymous enrollment, 30-item validation, assignment persistence, mode isolation, NA export, admin protection, idempotent submission and origin/cookie checks.");
}finally{await mf.dispose();}
