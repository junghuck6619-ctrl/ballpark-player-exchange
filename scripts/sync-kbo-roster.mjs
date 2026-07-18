import { writeFile, mkdir } from "node:fs/promises";

const BASE="https://www.koreabaseball.com";
const CDN="https://6ptotvmi5753.edge.naverncp.com/KBO_IMAGE";
const teamMeta={
  삼성:{full:"삼성 라이온즈",color:"#1965b3",code:"SS"}, LG:{full:"LG 트윈스",color:"#b51f39",code:"LG"}, KT:{full:"KT 위즈",color:"#222222",code:"KT"},
  KIA:{full:"KIA 타이거즈",color:"#e32b35",code:"HT"}, 두산:{full:"두산 베어스",color:"#252e3b",code:"OB"}, 한화:{full:"한화 이글스",color:"#f06b24",code:"HH"},
  NC:{full:"NC 다이노스",color:"#315288",code:"NC"}, 롯데:{full:"롯데 자이언츠",color:"#17356b",code:"LT"}, SSG:{full:"SSG 랜더스",color:"#d9212d",code:"SK"}, 키움:{full:"키움 히어로즈",color:"#820024",code:"WO"},
};
const clean=s=>s.replace(/<[^>]+>/g,"").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").trim();
const fetchText=async url=>{const r=await fetch(url,{headers:{"user-agent":"Mozilla/5.0 Ballpark roster sync"}});if(!r.ok)throw new Error(`${r.status} ${url}`);return r.text()};
const register=await fetchText(`${BASE}/Player/RegisterAll.aspx`);
const tablePattern=/<table class="tData tDays"[\s\S]*?<tbody>[\s\S]*?<th scope="row" class="fir">([^<]+)<br\/><br\/>(\d+)명<\/th>([\s\S]*?)<\/tr>[\s\S]*?<\/table>/g;
const clubs=[]; let match;
while((match=tablePattern.exec(register))){
  const team=clean(match[1]); if(!teamMeta[team])continue;
  const cells=[...match[3].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m=>m[1]);
  const positions=["투수","포수","내야수","외야수"];
  const players=[];
  for(let i=2;i<6;i++)for(const li of cells[i]?.matchAll(/<li>([^<]+)\(([^)]+)\)<\/li>/g)??[])players.push({name:clean(li[1]),number:li[2],pos:positions[i-2]});
  const starterSlots={투수:5,포수:1,내야수:2,외야수:2};
  for(const player of players){player.rosterRole=starterSlots[player.pos]>0?"STARTER":"BENCH";starterSlots[player.pos]--}
  clubs.push({team,...teamMeta[team],logoUrl:`${CDN}/emblem/regular/2026/emblem_${teamMeta[team].code}.png`,players});
}
async function enrich(club,player){
  try{
    const html=await fetchText(`${BASE}/Player/Search.aspx?searchWord=${encodeURIComponent(player.name)}`);
    const rows=[...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m=>m[1]).filter(row=>row.includes(`>${player.name}<`)&&row.includes(`/Record/Player/`));
    const preferred=rows.find(row=>clean(row).includes(club.team))||rows[0]||"";
    const id=preferred.match(/playerId=(\d+)/)?.[1]||null;
    return {...player,playerId:id,imageUrl:id?`${CDN}/person/middle/2026/${id}.jpg`:null};
  }catch{return {...player,playerId:null,imageUrl:null}}
}

const number=value=>Number(String(value||"0").replace(/[^0-9.-]/g,""))||0;
const innings=value=>{const text=String(value||"0").trim();const [whole,fraction]=text.split(/\s+/);let result=number(whole);if(fraction?.includes("/")){const [a,b]=fraction.split("/").map(number);result+=b?a/b:0}return result};
async function dailyHistory(player){
  if(!player.playerId)return [];
  try{
    const pitcher=player.pos==="투수";
    const kind=pitcher?"Pitcher":"Hitter";
    const html=await fetchText(`${BASE}/Record/Player/${kind}Detail/Daily.aspx?playerId=${player.playerId}`);
    const rows=[...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(match=>[...match[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(cell=>clean(cell[1]))).filter(cells=>/^\d{2}\.\d{2}$/.test(cells[0]||""));
    return rows.map(cells=>{
      let rawScore=0;
      if(pitcher){
        const result=cells[3]||"";
        rawScore=innings(cells[6])+number(cells[11])*.5+(result.includes("승")?3:0)+(result.includes("세")?2:0)+(result.includes("홀")?1.5:0)-number(cells[7])*.3-number(cells[9])*.5-number(cells[13])*2;
      }else{
        rawScore=number(cells[7])+number(cells[8])+number(cells[9])*2+number(cells[10])*4+number(cells[14])*.5+number(cells[12])+number(cells[11])*.5+number(cells[6])*.5-number(cells[16])*.3-number(cells[17])*.5;
      }
      return {date:`2026-${cells[0].replace(".","-")}`,opponent:cells[1],rawScore:+rawScore.toFixed(2),sampleSize:+(pitcher?innings(cells[6]):number(cells[4])).toFixed(2),appearance:pitcher?cells[2]:null,result:pitcher?cells[3]:null,performanceScore:0};
    });
  }catch{return []}
}
const queue=clubs.flatMap(club=>club.players.map(player=>({club,player}))); let cursor=0;
async function worker(){while(cursor<queue.length){const job=queue[cursor++];const index=job.club.players.indexOf(job.player);job.club.players[index]=await enrich(job.club,job.player)}}
await Promise.all(Array.from({length:12},worker));
const historyQueue=clubs.flatMap(club=>club.players);cursor=0;
async function historyWorker(){while(cursor<historyQueue.length){const player=historyQueue[cursor++];player.gameLogs=await dailyHistory(player)}}
await Promise.all(Array.from({length:10},historyWorker));
for(const player of historyQueue){
  if(player.pos==="투수"){
    const starts=player.gameLogs.filter(log=>log.appearance?.includes("선발")).length;
    const saves=player.gameLogs.filter(log=>log.result?.includes("세")).length;
    const holds=player.gameLogs.filter(log=>log.result?.includes("홀")).length;
    player.pitcherRole=starts>=Math.max(2,player.gameLogs.length*.35)?"선발":saves>holds?"마무리":"구원";
  }
  player.comparisonGroup=player.pos==="투수"?`투수-${player.pitcherRole}`:`타자-${player.pos}`;
}
const dates=[...new Set(historyQueue.flatMap(player=>player.gameLogs.map(log=>log.date)))].sort();
const cumulative=new Map(historyQueue.map(player=>[player,{raw:0,sample:0}]));
for(const date of dates){
  for(const player of historyQueue)for(const log of player.gameLogs.filter(log=>log.date===date)){const state=cumulative.get(player);state.raw+=log.rawScore;state.sample+=log.sampleSize}
  const groups=new Map();
  for(const player of historyQueue){const state=cumulative.get(player);if(!state.sample)continue;const group=groups.get(player.comparisonGroup)||[];group.push({player,value:state.raw/state.sample});groups.set(player.comparisonGroup,group)}
  for(const members of groups.values()){
    const mean=members.reduce((sum,item)=>sum+item.value,0)/members.length;
    const variance=members.reduce((sum,item)=>sum+(item.value-mean)**2,0)/Math.max(1,members.length);
    const deviation=Math.sqrt(variance)||1;
    for(const {player,value} of members){const state=cumulative.get(player);const threshold=player.pos==="투수"?20:60;const reliability=state.sample/(state.sample+threshold);const normalized=Math.max(-100,Math.min(100,(value-mean)/deviation*33.333*reliability));for(const log of player.gameLogs.filter(log=>log.date===date)){log.performanceScore=+normalized.toFixed(1);log.reliability=+reliability.toFixed(3);log.groupAverage=+mean.toFixed(3)}}
  }
}
for(const player of historyQueue){const last=player.gameLogs.at(-1);player.reliability=last?.reliability||0;player.seasonRelativeScore=last?.performanceScore||0}
await mkdir("app/data",{recursive:true});
await writeFile("app/data/kbo-roster.json",JSON.stringify({updatedAt:new Date().toISOString(),source:`${BASE}/Player/RegisterAll.aspx`,clubs},null,2),"utf8");
console.log(`${clubs.length} clubs, ${clubs.reduce((n,c)=>n+c.players.length,0)} active roster players synced`);
