import { admin,checkPassword,cookie,json,sameOrigin,sign } from "../../../../lib/server";
export async function GET(request:Request){try{return json({authenticated:await admin(request)});}catch{return json({authenticated:false});}}
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:"請從研究者頁面登入。"},403);
 try{const b=await request.json() as {password?:string};if(!await checkPassword(b.password))return json({error:"存取碼不正確。"},401);return json({authenticated:true},200,{"Set-Cookie":cookie(request,"cdc_researcher",await sign("admin:"+(Date.now()+3600000)),3600)});}catch{return json({error:"暫時未能登入。"},503);}
}
