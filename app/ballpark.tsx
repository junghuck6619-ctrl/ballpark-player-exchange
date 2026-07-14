"use client";

import { useMemo, useState } from "react";

type Player = { id: number; name: string; team: string; pos: string; price: number; change: number; volume: number; season: number; demand: number; three: number; color: string; stat: string };
type Holding = { playerId: number; quantity: number; average: number };
type View = "홈" | "선수마켓" | "포트폴리오" | "랭킹" | "관리자";

const initialPlayers: Player[] = [
  { id: 1, name: "김도영", team: "KIA", pos: "내야수", price: 25350, change: 4.8, volume: 18420, season: 72, demand: 35, three: 61, color: "#e32b35", stat: "AVG .347 · 22 HR · 29 SB" },
  { id: 2, name: "류현진", team: "한화", pos: "투수", price: 18420, change: 2.3, volume: 12850, season: 61, demand: 42, three: 76, color: "#f06b24", stat: "ERA 2.94 · 91 K · 9 W" },
  { id: 3, name: "문동주", team: "한화", pos: "투수", price: 12100, change: -1.8, volume: 9890, season: 38, demand: -12, three: 52, color: "#f06b24", stat: "ERA 3.71 · 84 K · 7 W" },
  { id: 4, name: "구자욱", team: "삼성", pos: "외야수", price: 16880, change: 6.2, volume: 15310, season: 81, demand: 58, three: 67, color: "#1965b3", stat: "AVG .331 · 18 HR · 74 RBI" },
  { id: 5, name: "김택연", team: "두산", pos: "투수", price: 6840, change: 8.6, volume: 22140, season: 78, demand: 66, three: 24, color: "#252e3b", stat: "ERA 1.98 · 22 SV · 53 K" },
  { id: 6, name: "윤도현", team: "KIA", pos: "내야수", price: 1780, change: 12.4, volume: 7300, season: 65, demand: 73, three: 18, color: "#e32b35", stat: "AVG .302 · 6 HR · 11 SB" },
];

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
  const [trade, setTrade] = useState<{ type: "매수" | "매도"; player: Player } | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");
  const filtered = players.filter(p => (filter === "전체" || p.pos === filter || p.team === filter) && (p.name.includes(query) || p.team.includes(query)));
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

  function updatePrices() {
    setPlayers(list => list.map(p => { const c = score(p); const rate = Math.max(-.2, Math.min(.2, c / 100 * .2)); return { ...p, price: Math.max(100, Math.round(p.price * (1 + rate))), change: +(rate * 100).toFixed(1) }; }));
    setNotice("40·40·20 점수를 반영해 전체 시세를 업데이트했습니다.");
  }

  return <div className="shell">
    <header><button className="brand" onClick={() => {setView("홈");setSelected(null)}}><span>BP</span><b>Ballpark</b><small>PLAYER EXCHANGE</small></button><nav>{(["홈","선수마켓","포트폴리오","랭킹"] as View[]).map(v => <button className={view===v&&!selected?"active":""} onClick={()=>{setView(v);setSelected(null)}} key={v}>{v}</button>)}</nav><div className="wallet"><small>내 자산</small><b>{fmt(total)}</b></div><button className="admin" onClick={()=>{setView("관리자");setSelected(null)}}>관리자</button></header>
    {notice && <div className="toast" onClick={()=>setNotice("")}>{notice}<span>×</span></div>}
    <main>
      {selected ? <PlayerDetail player={players.find(p=>p.id===selected.id)||selected} onBack={()=>setSelected(null)} onTrade={type=>setTrade({type, player:players.find(p=>p.id===selected.id)||selected})}/> :
      view === "홈" ? <Home players={players} total={total} balance={balance} holdingsValue={holdingsValue} onPlayer={setSelected} onMarket={()=>setView("선수마켓")}/> :
      view === "선수마켓" ? <Market players={filtered} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} onPlayer={setSelected} onTrade={(type,p)=>setTrade({type,player:p})}/> :
      view === "포트폴리오" ? <Portfolio players={players} holdings={holdings} balance={balance} value={holdingsValue} cost={cost}/> :
      view === "랭킹" ? <Ranking total={total}/> : <Admin players={players} updatePrices={updatePrices}/>} 
    </main>
    {trade && <TradeModal trade={trade} quantity={quantity} setQuantity={setQuantity} balance={balance} holding={holdings.find(h=>h.playerId===trade.player.id)?.quantity||0} close={()=>setTrade(null)} execute={executeTrade}/>} 
  </div>
}

function Home({players,total,balance,holdingsValue,onPlayer,onMarket}:{players:Player[];total:number;balance:number;holdingsValue:number;onPlayer:(p:Player)=>void;onMarket:()=>void}) {
  const rising=[...players].sort((a,b)=>b.change-a.change);
  return <><section className="hero"><div><p className="eyebrow">2026 KBO VIRTUAL MARKET</p><h1>기록을 읽고,<br/><em>가치를 먼저 발견하세요.</em></h1><p>선수의 경기력과 시장 수급을 분석해 저평가된 선수를 찾는 가상 투자 리그</p><button className="primary" onClick={onMarket}>선수 마켓 둘러보기 →</button></div><div className="market-card"><div className="market-head"><span>MARKET LIVE</span><i/> <small>7월 15일 00:53 기준</small></div>{rising.slice(0,3).map((p,i)=><button onClick={()=>onPlayer(p)} key={p.id}><b>{i+1}</b><span><strong>{p.name}</strong><small>{p.team} · {p.pos}</small></span><span className="right"><strong>{fmt(p.price)}</strong><small className={p.change>=0?"up":"down"}>{p.change>0?"▲":"▼"} {Math.abs(p.change)}%</small></span></button>)}</div></section>
  <section className="stats"><div><small>총 자산</small><b>{fmt(total)}</b><em>시즌 계좌</em></div><div><small>보유 포인트</small><b>{fmt(balance)}</b><em>거래 가능</em></div><div><small>선수 평가금액</small><b>{fmt(holdingsValue)}</b><em className="up">+7.4%</em></div><div><small>현재 순위</small><b>128위</b><em>상위 8.2%</em></div></section>
  <section className="section"><div className="title"><div><p className="eyebrow">MARKET SIGNAL</p><h2>오늘의 시장 신호</h2></div><button onClick={onMarket}>전체 선수 보기 →</button></div><div className="signal-grid"><Signal title="급등" badge="MOMENTUM" p={rising[0]} onPlayer={onPlayer}/><Signal title="저평가 포착" badge="VALUE PICK" p={[...players].sort((a,b)=>score(b)-b.price/400-(score(a)-a.price/400))[0]} onPlayer={onPlayer}/><Signal title="거래량 1위" badge="HOT" p={[...players].sort((a,b)=>b.volume-a.volume)[0]} onPlayer={onPlayer}/></div></section></>
}

function Signal({title,badge,p,onPlayer}:{title:string;badge:string;p:Player;onPlayer:(p:Player)=>void}) { return <button className="signal" onClick={()=>onPlayer(p)}><div><span className="pill">{badge}</span><small>{title}</small></div><PlayerMark p={p}/><h3>{p.name}</h3><p>{p.team} · {p.pos}</p><b>{fmt(p.price)}</b><em className={p.change>=0?"up":"down"}>{p.change>0?"+":""}{p.change}%</em><div className="mini-bars">{[32,48,42,61,55,72,86,78,92,88].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div></button> }

function Market({players,query,setQuery,filter,setFilter,onPlayer,onTrade}:{players:Player[];query:string;setQuery:(s:string)=>void;filter:string;setFilter:(s:string)=>void;onPlayer:(p:Player)=>void;onTrade:(t:"매수"|"매도",p:Player)=>void}) { return <section className="page"><p className="eyebrow">PLAYER EXCHANGE</p><div className="title"><div><h1>선수 마켓</h1><p>기록과 수급을 비교해 다음 상승 선수를 찾아보세요.</p></div><label className="search">⌕<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="선수명 또는 팀 검색"/></label></div><div className="filters">{["전체","내야수","외야수","투수","KIA","한화","삼성"].map(f=><button className={filter===f?"active":""} onClick={()=>setFilter(f)} key={f}>{f}</button>)}</div><div className="table"><div className="tr th"><span>선수</span><span>시즌 기록</span><span>현재가</span><span>등락률</span><span>거래량</span><span>종합점수</span><span/></div>{players.map(p=><div className="tr" key={p.id}><button className="identity" onClick={()=>onPlayer(p)}><PlayerMark p={p}/><span><b>{p.name}</b><small>{p.team} · {p.pos}</small></span></button><span className="muted">{p.stat}</span><b>{fmt(p.price)}</b><b className={p.change>=0?"up":"down"}>{p.change>0?"+":""}{p.change}%</b><span>{p.volume.toLocaleString()}주</span><span className="score">{score(p).toFixed(1)}</span><span className="actions"><button onClick={()=>onTrade("매수",p)}>매수</button><button onClick={()=>onTrade("매도",p)}>매도</button></span></div>)}</div></section> }

function PlayerDetail({player,onBack,onTrade}:{player:Player;onBack:()=>void;onTrade:(t:"매수"|"매도")=>void}) { const c=score(player); return <section className="page detail"><button className="back" onClick={onBack}>← 선수 마켓</button><div className="detail-head"><PlayerMark p={player}/><div><p>{player.team} · {player.pos}</p><h1>{player.name} <small>#5</small></h1><span>{player.stat}</span></div><div className="quote"><small>현재가</small><b>{fmt(player.price)}</b><em className={player.change>=0?"up":"down"}>{player.change>0?"▲":"▼"} {Math.abs(player.change)}%</em></div><button className="buy" onClick={()=>onTrade("매수")}>매수</button><button className="sell" onClick={()=>onTrade("매도")}>매도</button></div><div className="detail-grid"><div className="chart-card"><div className="title"><div><small>PRICE HISTORY</small><h2>가격 흐름</h2></div><div className="filters compact"><button>1일</button><button className="active">1주</button><button>1개월</button><button>시즌</button></div></div><div className="big-chart">{[41,44,39,51,47,58,62,57,70,66,73,82,79,90,86,94].map((h,i)=><i key={i} style={{height:h+"%"}}/>)}</div><div className="chart-axis"><span>7/09</span><span>7/11</span><span>7/13</span><span>오늘</span></div></div><div className="why"><p className="eyebrow">WHY THIS PRICE?</p><h2>가격은 왜 움직였나요?</h2><p>세 가지 신호를 40·40·20으로 합산합니다.</p><Score label="시즌 경기력" value={player.season} weight="40%"/><Score label="시장 수급" value={player.demand} weight="40%"/><Score label="최근 3년" value={player.three} weight="20%"/><div className="composite"><span>최종 종합점수</span><b>{c>0?"+":""}{c.toFixed(1)}</b></div></div></div><div className="metrics"><div><small>거래량</small><b>{player.volume.toLocaleString()}주</b></div><div><small>매수 비중</small><b>68%</b></div><div><small>발행량</small><b>500,000주</b></div><div><small>시장 평가</small><b className="up">상승 우위</b></div></div></section> }
function Score({label,value,weight}:{label:string;value:number;weight:string}) { return <div className="score-row"><div><b>{label}</b><small>가중치 {weight}</small></div><span><i style={{width:Math.abs(value)+"%"}} className={value>=0?"positive":"negative"}/></span><b className={value>=0?"up":"down"}>{value>0?"+":""}{value}</b></div> }

function Portfolio({players,holdings,balance,value,cost}:{players:Player[];holdings:Holding[];balance:number;value:number;cost:number}) { return <section className="page"><p className="eyebrow">MY SEASON ACCOUNT</p><h1>내 포트폴리오</h1><div className="portfolio-hero"><div><small>총 자산</small><b>{fmt(balance+value)}</b><em className="up">평가손익 +{fmt(value-cost)} · +{cost?((value-cost)/cost*100).toFixed(1):0}%</em></div><div className="donut"/><div className="legend"><span><i/>보유 포인트 {Math.round(balance/(balance+value)*100)}%</span><span><i/>선수 자산 {Math.round(value/(balance+value)*100)}%</span></div></div><div className="table portfolio"><div className="tr th"><span>보유 선수</span><span>수량</span><span>평균 매수가</span><span>현재가</span><span>평가금액</span><span>평가손익</span></div>{holdings.map(h=>{const p=players.find(p=>p.id===h.playerId)!; const profit=(p.price-h.average)*h.quantity;return <div className="tr" key={h.playerId}><span className="identity"><PlayerMark p={p}/><span><b>{p.name}</b><small>{p.team}</small></span></span><b>{h.quantity}주</b><span>{fmt(h.average)}</span><b>{fmt(p.price)}</b><span>{fmt(p.price*h.quantity)}</span><b className={profit>=0?"up":"down"}>{profit>=0?"+":""}{fmt(profit)}</b></div>})}</div></section> }

function Ranking({total}:{total:number}) { const ranks=[["야구천재",1458200],["직관러",1392400],["불펜매니저",1319800],["데이터야구",1275000],["나",total]] as [string,number][]; return <section className="page"><p className="eyebrow">2026 SEASON LEAGUE</p><h1>투자 랭킹</h1><div className="tabs"><button className="active">총 자산</button><button>수익률</button><button>월간</button><button>시즌</button></div><div className="rank-list">{ranks.sort((a,b)=>b[1]-a[1]).map((r,i)=><div className={r[0]==="나"?"me":""} key={r[0]}><b>{i+1}</b><span className="avatar">{r[0][0]}</span><span><strong>{r[0]}</strong><small>{r[0]==="나"?"내 순위":"시즌 투자자"}</small></span><strong>{fmt(r[1])}</strong><em className="up">+{((r[1]-1000000)/10000).toFixed(1)}%</em></div>)}</div></section> }

function Admin({players,updatePrices}:{players:Player[];updatePrices:()=>void}) { const [weights,setWeights]=useState([40,40,20]); const valid=weights.reduce((a,b)=>a+b,0)===100; return <section className="page"><p className="eyebrow">SYSTEM CONTROL</p><div className="title"><div><h1>관리자 센터</h1><p>가격 엔진과 선수 시장을 관리합니다.</p></div><button className="primary" disabled={!valid} onClick={updatePrices}>전체 선수 가격 업데이트</button></div><div className="admin-grid"><div className="settings"><h2>가격 알고리즘 설정</h2><p>세 항목의 합은 반드시 100%여야 합니다.</p>{["시즌 경기성적","매수·매도 수급","최근 3년 성적"].map((l,i)=><label key={l}><span>{l}</span><input type="number" value={weights[i]} onChange={e=>setWeights(weights.map((v,n)=>n===i?+e.target.value:v))}/><b>%</b></label>)}<div className={valid?"valid":"invalid"}>가중치 합계 <b>{weights.reduce((a,b)=>a+b,0)}%</b> {valid?"✓":"— 100%로 맞춰주세요"}</div><div className="limits"><label><span>최대 상승률</span><b>+20%</b></label><label><span>최대 하락률</span><b>-20%</b></label><label><span>최소 가격</span><b>100P</b></label></div></div><div className="settings"><h2>선수 관리</h2><p>등록 선수 {players.length}명 · 현재 시장 운영 중</p>{players.slice(0,5).map(p=><div className="admin-player" key={p.id}><PlayerMark p={p}/><span><b>{p.name}</b><small>{p.team} · {p.pos}</small></span><strong>{fmt(p.price)}</strong><button>수정</button></div>)}<button className="outline">+ 신규 선수 상장</button></div></div></section> }

function TradeModal({trade,quantity,setQuantity,balance,holding,close,execute}:{trade:{type:"매수"|"매도";player:Player};quantity:number;setQuantity:(n:number)=>void;balance:number;holding:number;close:()=>void;execute:()=>void}) { const amount=trade.player.price*quantity; return <div className="modal-bg" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="modal"><button className="x" onClick={close}>×</button><p className="eyebrow">MARKET ORDER</p><h2>{trade.player.name} {trade.type}</h2><div className="trade-player"><PlayerMark p={trade.player}/><span><b>{trade.player.name}</b><small>{trade.player.team} · 현재가</small></span><strong>{fmt(trade.player.price)}</strong></div><label className="qty"><span>주문 수량</span><div><button onClick={()=>setQuantity(Math.max(1,quantity-1))}>−</button><input type="number" min="1" value={quantity} onChange={e=>setQuantity(Math.max(1,+e.target.value))}/><button onClick={()=>setQuantity(quantity+1)}>＋</button></div></label><div className="summary"><span>총 주문금액 <b>{fmt(amount)}</b></span><span>현재 보유 <b>{holding}주</b></span><span>거래 후 포인트 <b>{fmt(trade.type==="매수"?balance-amount:balance+amount)}</b></span></div><button className={trade.type==="매수"?"confirm buy":"confirm sell"} onClick={execute}>{trade.type} 주문 체결</button><small className="disclaimer">실제 현금과 무관한 가상 포인트 거래입니다.</small></div></div> }
function PlayerMark({p}:{p:Player}) { return <span className="player-mark" style={{background:p.color}}>{p.name.slice(-1)}</span> }
