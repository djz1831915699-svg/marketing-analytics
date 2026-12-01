import rawQuestions from "./survey.json";
export type Lang = "zh" | "en";
export type Answer = string | number;
export type Answers = Record<string, Answer>;
export type Question = {id:number; key:string; section:string; type:string; zh:string; en:string; scale?:string; options?:string[][]};
export const QUESTIONS = rawQuestions as Question[];
export const VERSION = "CDC-HK-30-v1.0";
export const GROUPS = [[0,0,0],[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,0,1],[0,1,1],[1,1,1]];
export const MEALS = [
 {id:"curry",zh:"咖喱牛筋腩飯套餐",en:"Curry Beef Brisket & Tendon Rice Set",index:0,x:25},
 {id:"chicken",zh:"去骨海南雞紅米炒飯套餐",en:"Boneless Hainanese Chicken with Red Rice Set",index:1,x:655},
 {id:"bbq",zh:"叉燒四寶飯套餐",en:"BBQ Pork Four-Treasure Rice Set",index:2,x:1288}
];
export const STORES:Record<string,string> = {S01:"中環 Central",S02:"旺角 Mong Kok",S03:"觀塘 Kwun Tong",S04:"沙田 Sha Tin",OPEN:"公開連結 Open link"};
export type Assignment = {id:string; group:number; meal:number; mode:string; store:string; submittedAt?:string|null; receipt?:string|null; createdAt?:string; emailAcceptedAt?:string|null};
export const PAGES = [
 {section:"A",zh:"您的用餐習慣",en:"Your dining habits",ids:[1,2,3,4,5,6]},
 {section:"B",zh:"食物體驗",en:"Food experience",ids:[7,8,9,10]},
 {section:"B",zh:"點餐與等候",en:"Ordering and waiting",ids:[11,12,13,14]},
 {section:"B",zh:"餐牌與整體體驗",en:"Menu and overall experience",ids:[15,16,17,18,19,20]},
 {section:"C",zh:"您的午餐選擇",en:"Your lunch choices",ids:[21,22,23]},
 {section:"D",zh:"看看這個午餐情境",en:"Consider this lunch scenario",ids:[24,25,26,27]},
 {section:"E",zh:"最後幾個問題",en:"A few final questions",ids:[28,29,30]}
];
export function isAnswer(q:Question,v:unknown) {
 if(q.type==="rating") return (typeof v==="number" && Number.isInteger(v) && v>=1 && v<=7) || (q.section==="B" && v==="NA");
 return typeof v==="string" && !!q.options?.some(o=>o[0]===v);
}
export function validateAnswers(input:unknown): {answers?:Answers; errors:number[]} {
 if(!input || typeof input!=="object" || Array.isArray(input)) return {errors:QUESTIONS.map(q=>q.id)};
 const a=input as Answers; const errors=QUESTIONS.filter(q=>!isAnswer(q,a[q.key])).map(q=>q.id);
 if(a.Q1_last_visit==="Never") errors.push(1);
 return errors.length?{errors}:{answers:Object.fromEntries(QUESTIONS.map(q=>[q.key,a[q.key]])),errors:[]};
}
export function segment(a:Answers) {
 const v=a.Q5_choice_share_change;
 return v==="Stopped visiting"?"Lapsed":typeof v==="string"&&v.startsWith("Decreased")?"Declining":v==="Remained unchanged"?"Stable":typeof v==="string"&&v.startsWith("Increased")?"Growing":"Unclassified";
}
export function scaleLabels(q:Question,lang:Lang) {
 const zh=lang==="zh";
 if(q.scale==="value")return zh?["非常不划算","一般","非常划算"]:["Very poor value","Neutral","Very good value"];
 if(q.scale==="likelihood")return zh?["非常不可能","一般","非常可能"]:["Very unlikely","Neutral","Very likely"];
 return zh?["非常不同意","一般","非常同意"]:["Strongly disagree","Neutral","Strongly agree"];
}
export function scenario(group:number,lang:Lang) {
 const [f,s,m]=GROUPS[group-1];const zh=lang==="zh";
 return [
  {title:zh?"餐點品質":"Food quality",body:f?(zh?"主菜及飯量採用統一份量標準，並按固定食譜製作，保持每次味道一致。":"Standardized main-dish and rice portions, prepared with a fixed recipe for consistent taste across visits."):(zh?"餐點沿用現行份量安排及製作方式。":"The meal uses the current portion arrangements and preparation process.")},
  {title:zh?"等候與取餐":"Waiting and pickup",body:s?(zh?"預計候餐 4–8 分鐘；點餐後可查看預計等候時間，取餐提示清楚。":"An estimated 4–8 minute wait, with an estimated waiting time displayed after ordering and clear pickup instructions."):(zh?"預計候餐 8–12 分鐘；沿用現行叫號及取餐方式。":"An estimated 8–12 minute wait, using the current order-calling and pickup process.")},
  {title:zh?"套餐選擇":"Meal options",body:m?(zh?"可從兩款配菜中選一款；套餐包括一杯飲品。":"Choose one of two side dishes; one drink is included."):(zh?"配菜固定；套餐包括一杯飲品。":"A fixed side dish; one drink is included.")}
 ];
}
