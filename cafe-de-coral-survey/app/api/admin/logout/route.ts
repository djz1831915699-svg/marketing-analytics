import { cookie,json,sameOrigin } from "../../../../lib/server";
export async function POST(request:Request){if(!sameOrigin(request))return json({error:"Forbidden"},403);return json({ok:true},200,{"Set-Cookie":cookie(request,"cdc_researcher","",0)});}
