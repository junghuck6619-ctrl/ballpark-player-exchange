"use client";

import { useState } from "react";
import rosterData from "./data/kbo-roster.json";

type PlayerStatus="ACTIVE"|"HALTED"|"DELISTED";
type Player = { id: number; name: string; team: string; pos: string; price: number; change: number; volume: number; season: number; demand: number; three: number; color: string; stat: string; imageUrl?: string|null; number?: string; status:PlayerStatus; event:string; maxIncrease:number; maxDecrease:number };
type Holding = { playerId: number; quantity: number; average: number };
type View = "홈" | "선수마켓" | "포트폴리오" | "랭킹" | "관리자";

const teamSeeds = rosterData.clubs.map(club=>({...club,players:club.players.map(player=>[player.name,player.pos,player.imageUrl,player.number] as const)}));

const changePattern=[4.8,-1.7,2.6,0.9,-3.2,6.1,-0.6,3.4,-2.1,1.3];
const initialPlayers: Player[] = teamSeeds.flatMap((club,ti)=>club.players.map(([name,pos,imageUrl,number],pi)=>{
  const id=ti*100+pi+1, star=Math.max(1,10-(pi%10));
  return { id,name,team:club.team,pos,price:Math.round(1600+star*1650+ti*190),change:+(changePattern[(pi+ti)%10]+(ti%3)*.2).toFixed(1),volume:3200+star*1370+ti*311,season:28+star*5+(ti%4)*3,demand:-12+star*7-(ti%3)*2,three:24+star*6-(ti%4)*2,color:club.color,imageUrl,number,status:"ACTIVE" as PlayerStatus,event:"없음",maxIncrease:20,maxDecrease:20,stat:pos==="투수"?`ERA ${(2.15+(pi%10)*.21).toFixed(2)} · ${38+star*7} K`:`AVG .${238+star*8} · ${2+star*2} HR`};
}));

const teams=teamSeeds.map(t=>t.team);

const fmt = (n: number) => Math.round(n).toLocaleString("ko-KR") + "P";
const score = (p: Player) => p.season * .4 + p.demand * .4 + p.three * .2;

export function Ballpark() {
  const [view, setView] = useState<View>("홈");
  const [players, setPlayers] = useState(initialPlayers);
  const [selected, setSelected] = useState<Player | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([{ playerId: 1, quantity: 8, average: 23100 }, { playerId: 5, quantity: 15, average: 6100 }]);
  const [balance, setBalance] = useState(650000);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("전체");
  const [sort, setSort] = useState<{key:"price"|"change";direction:"desc"|"asc"}|null>(null);
  const [trade, setTrade] = useState<{ type: "매수" | "매도"; player: Player } | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");
  const filtered = players.filter(p => (filter === "전체" || p.pos === filter || p.team === filter) && (p.name.includes(query) || p.team.includes(query))).sort((a,b)=>sort?(sort.direction==="desc"?b[sort.key]-a[sort.key]:a[sort.key]-b[sort.key]):a.id-b.id);
  const holdingsValue = holdings.reduce((sum, h) => sum + (players.find(p => p.id === h.playerId)?.price || 0) * h.quantity, 0);
  const cost = holdings.reduce((sum, h) => sum + h.average * h.quantity, 0);
  const total = balance + holdingsValue;

  function executeTrade() {
    if (!trade || quantity < 1) return;
    const amount = trade.player.price * quantity;
    const existing = holdings.find(h => h.playerId === trade.player.id);
    if (trade.type === "매수") {
      if (amount > balance) return setNotice("포인트가 부족합니다.");
      setBalance(v => v - amount);
      setHoldings(list => existing ? list.map(h => h.playerId === trade.player.id ? { ...h, average: Math.round((h.average * h.quantity + amount) / (h.quantity + quantity)), quantity: h.quantity + quantity } : h) : [...list, { playerId: trade.player.id, quantity, average: trade.player.price }]);
    } else {
      if (!existing || existing.quantity < quantity) return setNotice("보유 수량이 부족합니다.");
      setBalance(v => v + amount);
      setHoldings(list => list.map(h => h.playerId === trade.player.id ? { ...h, quantity: h.quantity - quantity } : h).filter(h => h.quantity > 0));
    }
    setPlayers(list => list.map(p => p.id === trade.player.id ? { ...p, volume: p.volume + quantity, demand: Math.max(-100, Math.min(100, p.demand + (trade.type === "매수" ? 1 : -1))) } : p));
    setNotice(`${trade.player.name} ${quantity}주 ${trade.type}가 체결되었습니다.`); setTrade(null); setQuantity(1);
  }
  function openTrade(type:"매수"|"매도",player:Player){if(player.status!=="ACTIVE")return setNotice(player.status==="HALTED"?`${player.name} 선수는 현재 거래가 일시정지되어 있습니다.`:`${player.name} 선수는 상장폐지된 종목입니다.`);setTrade({type,player})}

  function updatePrices() {
    setPlayers(list => list.map(p => { if(p.status!=="ACTIVE")return p;const c = score(p); const rate=c>=0?Math.min(p.maxIncrease/100,c/100*(p.maxIncrease/100)):-Math.min(p.maxDecrease/100,Math.abs(c)/100*(p.maxDecrease/100)); return { ...p, price: Math.max(100, Math.round(p.price * (1 + rate))), change: +(rate * 100).toFixed(1) }; }));
    setNotice("40·40·20 점수를 반영해 전체 시세를 업데이트했습니다.");
  }

  function toggleSort(key:"price"|"change") { setSort(current=>current?.key===key?{key,direction:current.direction==="desc"?"asc":"desc"}:{key,direction:"desc"}); }
  function listPlayer(player:Omit<Player,"id"|"change"|"volume"|"season"|"demand"|"three"|"color"|"stat"|"status"|"event"|"maxIncrease"|"maxDecrease">) {
    const team=teamSeeds.find(t=>t.team===player.team);
    setPlayers(list=>[...list,{...player,id:Math.max(...list.map(p=>p.id))+1,change:0,volume:0,season:0,demand:0,three:0,color:team?.color||"#183bfa",status:"ACTIVE",event:"없음",maxIncrease:20,maxDecrease:20,stat:"신규 상장 · 기록 집계 전"}]);
    setNotice(`${player.name} 선수가 ${fmt(player.price)}에 신규 상장되었습니다.`);
  }
  function updatePlayer(updated:Player){setPlayers(list=>list.map(p=>p.id===updated.id?updated:p));setSelected(current=>current?.id===updated.id?updated:current);setNotice(`${updated.name} 선수의 시장 설정을 저장했습니다.`)}

  return <div className="shell">
    <header><button className="brand" onClick={() => {setView("홈");setSelected(null)}}><span>BP</span><b>Ballpark</b><small>PLAYER EXCHANGE</small></button><nav>{(["홈","선수마켓","포트폴리오","랭킹"] as View[]).map(v => <button className={view===v&&!selected?"active":""} onClick={()=>{setView(v);setSelected(null)}} key={v}>{v}</button>)}</nav><div className="wallet"><small>내 자산</small><b>{fmt(total)}</b></div><button className="admin" onClick={()=>{setView("관리자");setSelected(null)}}>관리자</button></header>
    {notice && <div className="toast" onClick={()=>setNotice("")}>{notice}<span>×</span></div>}
    <main>
      {selected ? <PlayerDetail player={players.find(p=>p.id===selected.id)||selected} onBack={()=>setSelected(null)} onTrade={type=>openTrade(type,players.find(p=>p.id===selected.id)||selected)}/> :
      view === "홈" ? <Home players={players} total={total} balance={balance} holdingsValue={holdingsValue} onPlayer={setSelected} onMarket={()=>setView("선수마켓")}/> :
      view === "선수마켓" ? <Market players={filtered} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} sort={sort} toggleSort={toggleSort} onPlayer={setSelected} onTrade={openTrade}/> :
      view === "포트폴리오" ? <Portfolio players={players} holdings={holdings} balance={balance} value={holdingsValue} cost={cost}/> :
      view === "랭킹" ? <Ranking total={total}/> : <Admin players={players} updatePrices={updatePrices} listPlayer={listPlayer} updatePlayer={updatePlayer}/>} 
    </main>
    {trade && <TradeModal trade={trade} quantity={quantity} setQuantity={setQuantity} balance={balance} holding={holdings.find(h=>h.playerId===trade.player.id)?.quantity||0} close={()=>setTrade(null)} execute={executeTrade}/>} 
  </div>
}

function Home({players,total,balance,holdingsValue,onPlayer,onMarket}:{players:Player[];total:number;balance:number;holdingsValue:number;onPlayer:(p:Player)=>void;onMarket:()=>void}) {
  const rising=[...players].sort((a,b)=>b.change-a.change);
  return <><section className="hero"><div><p className="eyebrow">2026 KBO VIRTUAL MARKET</p><h1>기록을 읽고,<br/><em>가치를 먼저 발견하세요.</em></h1><p>선수의 경기력과 시장 수급을 분석해 저평가된 선수를 찾는 가상 투자 리그</p><button className="primary" onClick={onMarket}>선수 마켓 둘러보기 →</button></div><div className="market-card"><div className="market-head"><span>MARKET LIVE</span><i/> <small>7월 15일 00:53 기준</small></div>{rising.slice(0,3).map((p,i)=><button onClick={()=>onPlayer(p)} key={p.id}><b>{i+1}</b><span><strong>{p.name}</strong><small>{p.team} · {p.pos}</small></span><span className="right"><strong>{fmt(p.price)}</strong><small className={p.change>=0?"up":"down"}>{p.change>0?"▲":"▼"} {Math.abs(p.change)}%</small></span></button>)}</div></section>
  <section className="stats"><div><small>총 자산</small><b>{fmt(total)}</b><em>시즌 계좌</em></div><div><small>보유 포인트</small><b>{fmt(balance)}</b><em>거래 가능</em></div><div><small>선수 평가금액</small><b>{fmt(holdingsValue)}</b><em className="up">+7.4%</em></div><div><small>현재 순위</small><b>128위</b><em>상위 8.2%</em></div></section>
  <section className="section"><div className="title"><div><p className="eyebrow">MARKET SIGNAL</p><h2>오늘의 시장 신호</h2></div><button onClick={onMarket}>전체 선수 보기 →</button></div><div className="signal-grid"><Signal title="급등" badge="MOMENTUM" p={rising[0]} onPlayer={onPlayer}/><Signal title="저평가 포착" badge="VALUE PICK" p={[...players].sort((a,b)=>score(b)-b.price/400-(score(a)-a.price/400))[0]} onPlayer={onPlayer}/><Signal title="거래량 1위" badge="HOT" p={[...players].sort((a,b)=>b.volume-a.volume)[0]} onPlayer={onPlayer}/></div></section>
  <section className="risk-notice"><div className="risk-icon">!</div><div><b>가상투자 이용 전 꼭 확인하세요</b><p>Ballpark의 포인트와 선수 가격은 실제 현금·주식·금융상품과 연결되지 않습니다. 급격한 가격 변동 시 시장 보호를 위해 <strong>사이드카</strong>가 발동되어 해당 선수 또는 전체 시장의 거래가 일시 정지될 수 있습니다.</p></div><span>가상 포인트 전용<br/>실제 환전 불가</span></section></>
}

function Signal({title,badge,p,onPlayer}:{title:string;badge:string;p:Player;onPlayer:(p:Player)=>void}) { return <button className="signal" onClick={()=>onPlayer(p)}><div><span className="pill">{badge}</span><small>{title}</small></div><PlayerMark p={p}/><h3>{p.name}</h3><p>{p.team} · {p.pos}</p><b>{fmt(p.price)}</b><em className={p.change>=0?"up":"down"}>{p.change>0?"+":""}{p.change}%</em><div className="mini-bars">{[32,48,42,61,55,72,86,78,92,88].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div></button> }

function Market({players,query,setQuery,filter,setFilter,sort,toggleSort,onPlayer,onTrade}:{players:Player[];query:string;setQuery:(s:string)=>void;filter:string;setFilter:(s:string)=>void;sort:{key:"price"|"change";direction:"desc"|"asc"}|null;toggleSort:(key:"price"|"change")=>void;onPlayer:(p:Player)=>void;onTrade:(t:"매수"|"매도",p:Player)=>void}) {
  const club=teamSeeds.find(t=>t.team===filter);
  const average=players.length?players.reduce((sum,p)=>sum+p.change,0)/players.length:0;
  return <section className="page market-page">
    <p className="eyebrow">OFFICIAL KBO ACTIVE ROSTER · {initialPlayers.length} PLAYERS</p>
    <div className="title"><div><h1>선수 마켓</h1><p>KBO 10개 구단의 1군 등록 선수와 후보 선수 시세를 비교해보세요.</p></div><label className="search">⌕<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="선수명 또는 팀 검색"/></label></div>
    <div className="filter-label">구단 선택</div>
    <div className="team-filters"><button className={filter==="전체"?"active":""} onClick={()=>setFilter("전체")}>전체 구단</button>{teamSeeds.map(t=><button style={{"--team":t.color} as React.CSSProperties} className={filter===t.team?"active":""} onClick={()=>setFilter(t.team)} key={t.team}><img src={t.logoUrl} alt=""/>{t.team}<small>{t.players.length}명</small></button>)}</div>
    <div className="filters position-filters">{["전체","내야수","외야수","포수","투수"].map(f=><button className={filter===f?"active":""} onClick={()=>setFilter(f)} key={f}>{f}</button>)}</div>
    {club&&<div className="team-board" style={{"--team":club.color} as React.CSSProperties}>
      <div className="team-board-head"><div><span className="team-emblem"><img src={club.logoUrl} alt={`${club.full} 로고`}/></span><span><small>KBO 공식 1군 등록 명단</small><h2>{club.full}</h2></span></div><div><small>등록 선수 {players.length}명 평균 등락</small><b className={average>=0?"up":"down"}>{average>0?"+":""}{average.toFixed(2)}%</b></div></div>
      <div className="daily-grid">{players.map(p=><button onClick={()=>onPlayer(p)} key={p.id}><PlayerMark p={p}/><span>{p.name}<small>{p.pos} · #{p.number}</small></span><b className={p.change>=0?"up":"down"}>{p.change>0?"▲":"▼"} {Math.abs(p.change).toFixed(1)}%</b></button>)}</div>
    </div>}
    <div className="market-count"><b>{club?club.full:filter==="전체"?"KBO 전체":"선택 포지션"}</b><span>{players.length}개 종목</span><small>등락률은 가상 가격 엔진의 당일 변동치입니다.</small></div>
    <div className="table"><div className="tr th"><span>선수</span><span>시즌 기록</span><button className={sort?.key==="price"?"sorted":""} onClick={()=>toggleSort("price")}>현재가 <i>{sort?.key==="price"?(sort.direction==="desc"?"↓":"↑"):"↕"}</i></button><button className={sort?.key==="change"?"sorted":""} onClick={()=>toggleSort("change")}>오늘 등락률 <i>{sort?.key==="change"?(sort.direction==="desc"?"↓":"↑"):"↕"}</i></button><span>거래량</span><span>종합점수</span><span/></div>{players.map(p=><div className={`tr ${p.status!=="ACTIVE"?"inactive-row":""}`} key={p.id}><button className="identity" onClick={()=>onPlayer(p)}><PlayerMark p={p}/><span><b>{p.name} {p.status!=="ACTIVE"&&<StatusBadge status={p.status}/>}</b><small>{p.team} · {p.pos}{p.event!=="없음"?` · ${p.event}`:""}</small></span></button><span className="muted">{p.stat}</span><b>{fmt(p.price)}</b><b className={p.change>=0?"up":"down"}>{p.change>0?"+":""}{p.change.toFixed(1)}%</b><span>{p.volume.toLocaleString()}주</span><span className="score">{score(p).toFixed(1)}</span><span className="actions"><button disabled={p.status!=="ACTIVE"} onClick={()=>onTrade("매수",p)}>매수</button><button disabled={p.status!=="ACTIVE"} onClick={()=>onTrade("매도",p)}>매도</button></span></div>)}</div>
  </section>
}

function PlayerDetail({player,onBack,onTrade}:{player:Player;onBack:()=>void;onTrade:(t:"매수"|"매도")=>void}) { const c=score(player); return <section className="page detail"><button className="back" onClick={onBack}>← 선수 마켓</button><div className="detail-head"><PlayerMark p={player}/><div><p>{player.team} · {player.pos} · 1군 등록</p><h1>{player.name} <small>#{player.number||"-"}</small></h1><span>{player.stat}</span></div><div className="quote"><small>현재가</small><b>{fmt(player.price)}</b><em className={player.change>=0?"up":"down"}>{player.change>0?"▲":"▼"} {Math.abs(player.change)}%</em></div><button className="buy" onClick={()=>onTrade("매수")}>매수</button><button className="sell" onClick={()=>onTrade("매도")}>매도</button></div><div className="detail-grid"><div className="chart-card"><div className="title"><div><small>PRICE HISTORY</small><h2>가격 흐름</h2></div><div className="filters compact"><button>1일</button><button className="active">1주</button><button>1개월</button><button>시즌</button></div></div><div className="big-chart">{[41,44,39,51,47,58,62,57,70,66,73,82,79,90,86,94].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div><div className="chart-axis"><span>7/09</span><span>7/11</span><span>7/13</span><span>오늘</span></div></div><div className="why"><p className="eyebrow">WHY THIS PRICE?</p><h2>가격은 왜 움직였나요?</h2><p>세 가지 신호를 40·40·20으로 합산합니다.</p><Score label="시즌 경기력" value={player.season} weight="40%"/><Score label="시장 수급" value={player.demand} weight="40%"/><Score label="최근 3년" value={player.three} weight="20%"/><div className="composite"><span>최종 종합점수</span><b>{c>0?"+":""}{c.toFixed(1)}</b></div></div></div><div className="metrics"><div><small>거래량</small><b>{player.volume.toLocaleString()}주</b></div><div><small>매수 비중</small><b>68%</b></div><div><small>발행량</small><b>500,000주</b></div><div><small>시장 평가</small><b className="up">상승 우위</b></div></div></section> }
function Score({label,value,weight}:{label:string;value:number;weight:string}) { return <div className="score-row"><div><b>{label}</b><small>가중치 {weight}</small></div><span><i style={{width:Math.abs(value)+"%"}} className={value>=0?"positive":"negative"}/></span><b className={value>=0?"up":"down"}>{value>0?"+":""}{value}</b></div> }

function Portfolio({players,holdings,balance,value,cost}:{players:Player[];holdings:Holding[];balance:number;value:number;cost:number}) { return <section className="page"><p className="eyebrow">MY SEASON ACCOUNT</p><h1>내 포트폴리오</h1><div className="portfolio-hero"><div><small>총 자산</small><b>{fmt(balance+value)}</b><em className="up">평가손익 +{fmt(value-cost)} · +{cost?((value-cost)/cost*100).toFixed(1):0}%</em></div><div className="donut"/><div className="legend"><span><i/>보유 포인트 {Math.round(balance/(balance+value)*100)}%</span><span><i/>선수 자산 {Math.round(value/(balance+value)*100)}%</span></div></div><div className="table portfolio"><div className="tr th"><span>보유 선수</span><span>수량</span><span>평균 매수가</span><span>현재가</span><span>평가금액</span><span>평가손익</span></div>{holdings.map(h=>{const p=players.find(p=>p.id===h.playerId)!; const profit=(p.price-h.average)*h.quantity;return <div className="tr" key={h.playerId}><span className="identity"><PlayerMark p={p}/><span><b>{p.name}</b><small>{p.team}</small></span></span><b>{h.quantity}주</b><span>{fmt(h.average)}</span><b>{fmt(p.price)}</b><span>{fmt(p.price*h.quantity)}</span><b className={profit>=0?"up":"down"}>{profit>=0?"+":""}{fmt(profit)}</b></div>})}</div></section> }

function Ranking({total}:{total:number}) { const ranks=[["야구천재",1458200],["직관러",1392400],["불펜매니저",1319800],["데이터야구",1275000],["나",total]] as [string,number][]; return <section className="page"><p className="eyebrow">2026 SEASON LEAGUE</p><h1>투자 랭킹</h1><div className="tabs"><button className="active">총 자산</button><button>수익률</button><button>월간</button><button>시즌</button></div><div className="rank-list">{ranks.sort((a,b)=>b[1]-a[1]).map((r,i)=><div className={r[0]==="나"?"me":""} key={r[0]}><b>{i+1}</b><span className="avatar">{r[0][0]}</span><span><strong>{r[0]}</strong><small>{r[0]==="나"?"내 순위":"시즌 투자자"}</small></span><strong>{fmt(r[1])}</strong><em className="up">+{((r[1]-1000000)/10000).toFixed(1)}%</em></div>)}</div></section> }

function Admin({players,updatePrices,listPlayer,updatePlayer}:{players:Player[];updatePrices:()=>void;listPlayer:(player:Omit<Player,"id"|"change"|"volume"|"season"|"demand"|"three"|"color"|"stat"|"status"|"event"|"maxIncrease"|"maxDecrease">)=>void;updatePlayer:(player:Player)=>void}) {
  const [weights,setWeights]=useState([40,40,20]); const [ipo,setIpo]=useState(false); const [draftSearch,setDraftSearch]=useState(""); const [search,setSearch]=useState(""); const [editing,setEditing]=useState<Player|null>(null); const valid=weights.reduce((a,b)=>a+b,0)===100;
  const results=players.filter(p=>!search||p.name.includes(search)||p.team.includes(search)).slice(0,12);
  return <section className="page"><p className="eyebrow">SYSTEM CONTROL</p><div className="title"><div><h1>관리자 센터</h1><p>가격 엔진과 선수 시장을 관리합니다.</p></div><button className="primary" disabled={!valid} onClick={updatePrices}>전체 선수 가격 업데이트</button></div><div className="admin-grid"><div className="settings"><h2>가격 알고리즘 설정</h2><p>세 항목의 합은 반드시 100%여야 합니다.</p>{["시즌 경기성적","매수·매도 수급","최근 3년 성적"].map((l,i)=><label key={l}><span>{l}</span><input type="number" value={weights[i]} onChange={e=>setWeights(weights.map((v,n)=>n===i?+e.target.value:v))}/><b>%</b></label>)}<div className={valid?"valid":"invalid"}>가중치 합계 <b>{weights.reduce((a,b)=>a+b,0)}%</b> {valid?"✓":"— 100%로 맞춰주세요"}</div><div className="limits"><label><span>최대 상승률</span><b>+20%</b></label><label><span>최대 하락률</span><b>-20%</b></label><label><span>최소 가격</span><b>100P</b></label></div></div><div className="settings player-management"><div className="management-head"><div><h2>선수 관리</h2><p>전체 {players.length}명 · 거래정지 {players.filter(p=>p.status==="HALTED").length}명 · 상장폐지 {players.filter(p=>p.status==="DELISTED").length}명</p></div><button className="outline compact-outline" onClick={()=>setIpo(true)}>+ 신규 상장</button></div><form className="admin-search" onSubmit={e=>{e.preventDefault();setSearch(draftSearch.trim())}}><input value={draftSearch} onChange={e=>setDraftSearch(e.target.value)} placeholder="선수명 또는 구단 검색"/><button>검색</button></form><div className="admin-results">{results.map(p=><div className="admin-player" key={p.id}><PlayerMark p={p}/><span><b>{p.name} <StatusBadge status={p.status}/></b><small>{p.team} · {p.pos} · #{p.number||"-"}</small></span><strong>{fmt(p.price)}</strong><button onClick={()=>setEditing(p)}>수정</button></div>)}{!results.length&&<div className="empty-result">검색된 선수가 없습니다.</div>}</div></div></div>{ipo&&<IpoModal close={()=>setIpo(false)} submit={player=>{listPlayer(player);setIpo(false)}}/>}{editing&&<EditPlayerModal player={editing} close={()=>setEditing(null)} save={player=>{updatePlayer(player);setEditing(null)}}/>}</section>
}

function StatusBadge({status}:{status:PlayerStatus}){return <small className={`status-badge ${status.toLowerCase()}`}>{status==="ACTIVE"?"거래중":status==="HALTED"?"거래정지":"상장폐지"}</small>}

function EditPlayerModal({player,close,save}:{player:Player;close:()=>void;save:(player:Player)=>void}){
  const [draft,setDraft]=useState(player); const set=<K extends keyof Player>(key:K,value:Player[K])=>setDraft(v=>({...v,[key]:value}));
  return <div className="modal-bg"><form className="modal edit-player-modal" onSubmit={e=>{e.preventDefault();save(draft)}}><button type="button" className="x" onClick={close}>×</button><p className="eyebrow">PLAYER MARKET CONTROL</p><div className="edit-player-head"><PlayerMark p={draft}/><div><h2>{draft.name}</h2><p>{draft.team} · {draft.pos} · #{draft.number}</p></div><StatusBadge status={draft.status}/></div><div className="form-grid edit-grid"><label><span>소속 구단</span><select value={draft.team} onChange={e=>set("team",e.target.value)}>{teams.map(t=><option key={t}>{t}</option>)}</select></label><label><span>현재 시장가</span><input type="number" min="100" step="100" value={draft.price} onChange={e=>set("price",Math.max(100,+e.target.value))}/></label><label><span>당일 등락률 (%)</span><input type="number" step="0.1" value={draft.change} onChange={e=>set("change",+e.target.value)}/></label><label><span>시즌 경기력 점수</span><input type="number" min="-100" max="100" value={draft.season} onChange={e=>set("season",+e.target.value)}/></label><label><span>시장 수급 점수</span><input type="number" min="-100" max="100" value={draft.demand} onChange={e=>set("demand",+e.target.value)}/></label><label><span>최근 3년 점수</span><input type="number" min="-100" max="100" value={draft.three} onChange={e=>set("three",+e.target.value)}/></label><label><span>일일 최대 상승률 (%)</span><input type="number" min="0" max="100" value={draft.maxIncrease} onChange={e=>set("maxIncrease",+e.target.value)}/></label><label><span>일일 최대 하락률 (%)</span><input type="number" min="0" max="100" value={draft.maxDecrease} onChange={e=>set("maxDecrease",+e.target.value)}/></label></div><div className="event-control"><label><span>선수 이벤트</span><select value={draft.event} onChange={e=>set("event",e.target.value)}>{["없음","부상","이적","논란","사고","1군 말소","복귀","FA","은퇴","징계"].map(v=><option key={v}>{v}</option>)}</select></label><p>이벤트는 선수 상세와 관리자 기록에 표시됩니다. 필요하면 아래에서 즉시 거래를 정지하세요.</p></div><div className="market-status-control"><b>거래 상태</b><div><button type="button" className={draft.status==="ACTIVE"?"active":""} onClick={()=>set("status","ACTIVE")}>거래 재개</button><button type="button" className={draft.status==="HALTED"?"halt active":"halt"} onClick={()=>set("status","HALTED")}>거래 일시정지</button><button type="button" className={draft.status==="DELISTED"?"delist active":"delist"} onClick={()=>set("status","DELISTED")}>상장폐지</button></div><small>상장폐지된 선수는 관리자에서 다시 상태를 변경하기 전까지 거래할 수 없습니다.</small></div><div className="edit-summary"><span>종합 가격점수</span><b>{score(draft).toFixed(1)}점</b><span>설정 시장가</span><b>{fmt(draft.price)}</b></div><button className="confirm save-player" type="submit">변경사항 저장</button></form></div>
}

const gradePrices={S:30000,A:20000,B:10000,C:4000,D:1000};
function IpoModal({close,submit}:{close:()=>void;submit:(player:Omit<Player,"id"|"change"|"volume"|"season"|"demand"|"three"|"color"|"stat"|"status"|"event"|"maxIncrease"|"maxDecrease">)=>void}) {
  const [name,setName]=useState(""); const [team,setTeam]=useState("KIA"); const [pos,setPos]=useState("내야수"); const [grade,setGrade]=useState<keyof typeof gradePrices>("D"); const [price,setPrice]=useState(1000); const [supply,setSupply]=useState(500000);
  function selectGrade(g:keyof typeof gradePrices){setGrade(g);setPrice(gradePrices[g])}
  return <div className="modal-bg"><form className="modal ipo-modal" onSubmit={e=>{e.preventDefault();if(name.trim())submit({name:name.trim(),team,pos,price})}}><button type="button" className="x" onClick={close}>×</button><p className="eyebrow">NEW PLAYER IPO</p><h2>신규 선수 상장</h2><p className="ipo-help">선수 등급에 따른 권장 시초가를 적용한 뒤 원하는 가격으로 직접 조정할 수 있습니다.</p><div className="form-grid"><label><span>선수명</span><input required value={name} onChange={e=>setName(e.target.value)} placeholder="예: 김새싹"/></label><label><span>소속 구단</span><select value={team} onChange={e=>setTeam(e.target.value)}>{teams.map(t=><option key={t}>{t}</option>)}</select></label><label><span>포지션</span><select value={pos} onChange={e=>setPos(e.target.value)}>{["내야수","외야수","포수","투수"].map(p=><option key={p}>{p}</option>)}</select></label><label><span>총 발행량</span><input type="number" min="1" value={supply} onChange={e=>setSupply(+e.target.value)}/></label></div><div className="grade-title"><b>선수 등급 · 생성 가격 비율</b><small>등급을 누르면 권장 시초가가 적용됩니다.</small></div><div className="grade-grid">{(Object.keys(gradePrices) as (keyof typeof gradePrices)[]).map(g=><button type="button" className={grade===g?"active":""} onClick={()=>selectGrade(g)} key={g}><b>{g}</b><span>{g==="S"?"슈퍼스타":g==="A"?"스타":g==="B"?"주전":g==="C"?"백업":"신인"}</span><small>{fmt(gradePrices[g])}</small></button>)}</div><label className="opening-price"><span>최종 시작가</span><div><input type="number" min="100" step="100" value={price} onChange={e=>setPrice(Math.max(100,+e.target.value))}/><b>P</b></div><small>최소 시작가는 100P이며 상장 후 가격 엔진이 적용됩니다.</small></label><div className="ipo-preview"><span>상장 미리보기</span><b>{name||"새 선수"}</b><small>{team} · {pos} · {grade}등급</small><strong>{fmt(price)}</strong></div><button className="confirm ipo-confirm" type="submit">선수 상장하기</button></form></div>
}

function TradeModal({trade,quantity,setQuantity,balance,holding,close,execute}:{trade:{type:"매수"|"매도";player:Player};quantity:number;setQuantity:(n:number)=>void;balance:number;holding:number;close:()=>void;execute:()=>void}) { const amount=trade.player.price*quantity; return <div className="modal-bg" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="modal"><button className="x" onClick={close}>×</button><p className="eyebrow">MARKET ORDER</p><h2>{trade.player.name} {trade.type}</h2><div className="trade-player"><PlayerMark p={trade.player}/><span><b>{trade.player.name}</b><small>{trade.player.team} · 현재가</small></span><strong>{fmt(trade.player.price)}</strong></div><label className="qty"><span>주문 수량</span><div><button onClick={()=>setQuantity(Math.max(1,quantity-1))}>−</button><input type="number" min="1" value={quantity} onChange={e=>setQuantity(Math.max(1,+e.target.value))}/><button onClick={()=>setQuantity(quantity+1)}>＋</button></div></label><div className="summary"><span>총 주문금액 <b>{fmt(amount)}</b></span><span>현재 보유 <b>{holding}주</b></span><span>거래 후 포인트 <b>{fmt(trade.type==="매수"?balance-amount:balance+amount)}</b></span></div><button className={trade.type==="매수"?"confirm buy":"confirm sell"} onClick={execute}>{trade.type} 주문 체결</button><small className="disclaimer">실제 현금과 무관한 가상 포인트 거래입니다.</small></div></div> }
function PlayerMark({p}:{p:Player}) { return <span className="player-mark" role="img" aria-label={`${p.name} KBO 등록 사진`} style={{"--player":p.color,"--tone":`${(p.id*37)%360}`} as React.CSSProperties}><i className="portrait-head"/><i className="portrait-body"/>{p.imageUrl&&<img src={p.imageUrl} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display="none"}}/>}</span> }
