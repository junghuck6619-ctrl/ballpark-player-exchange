import { NextResponse } from "next/server";

const KBO="https://www.koreabaseball.com";
const dateKey=(date:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).format(date).replaceAll("-","");

async function fetchDay(date:string){
  const landing=await fetch(`${KBO}/Schedule/GameCenter/Main.aspx`,{headers:{"user-agent":"Mozilla/5.0 Ballpark Schedule"},cache:"no-store"});
  const cookie=landing.headers.get("set-cookie")?.split(";")[0]||"";
  const body=new URLSearchParams({leId:"1",srId:"0,1,3,4,5,6,7,8,9",date});
  const response=await fetch(`${KBO}/ws/Main.asmx/GetKboGameList`,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded; charset=UTF-8","x-requested-with":"XMLHttpRequest","referer":`${KBO}/Schedule/GameCenter/Main.aspx`,cookie,"user-agent":"Mozilla/5.0 Ballpark Schedule"},body,cache:"no-store"});
  if(!response.ok)throw new Error(`KBO schedule ${response.status}`);
  const data=await response.json() as {game?:Record<string,unknown>[]};
  return (data.game||[]).map(game=>({id:game.G_ID,date:game.G_DT,time:game.G_TM,stadium:game.S_NM,away:game.AWAY_NM,home:game.HOME_NM,awayScore:Number(game.T_SCORE_CN||0),homeScore:Number(game.B_SCORE_CN||0),state:String(game.GAME_STATE_SC),inning:Number(game.GAME_INN_NO||0),cancel:String(game.CANCEL_SC_NM||"")}));
}

export async function GET(){
  const now=new Date();
  const dates=[-3,-2,-1,0,1,2,3].map(offset=>dateKey(new Date(now.getTime()+offset*86400000)));
  try{return NextResponse.json({updatedAt:new Date().toISOString(),dates,games:(await Promise.all(dates.map(fetchDay))).flat()},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=120"}})}catch{return NextResponse.json({updatedAt:new Date().toISOString(),dates,games:[],error:"schedule_unavailable"},{status:200})}
}
