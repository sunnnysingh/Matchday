const $=id=>document.getElementById(id);let db=null,t=null,players=[],matches=[],draft=null,channel=null;
const cfgKey="matchday_cfg";const active=()=>players.filter(p=>p.active);const ids=m=>[m.a1,m.a2,m.b1,m.b2];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{document.querySelectorAll("main section").forEach(x=>x.classList.add("hidden"));$(b.dataset.tab).classList.remove("hidden");document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("alt",x!==b));});
function say(s){$("msg").textContent=s}
function setOn(v){$("status").textContent=v?"Connected":"Not connected";["shuffle","add"].forEach(id=>$(id).disabled=!v)}
async function connect(url,key,name){
 db=window.supabase.createClient(url,key);
 let q=await db.from("tournaments").select("*").eq("name",name).order("created_at",{ascending:false}).limit(1);if(q.error)throw q.error;
 t=q.data[0];if(!t){q=await db.from("tournaments").insert({name}).select().single();if(q.error)throw q.error;t=q.data}
 await refresh();setOn(true);
 if(channel)db.removeChannel(channel);
 channel=db.channel("matchday").on("postgres_changes",{event:"*",schema:"public",table:"players",filter:`tournament_id=eq.${t.id}`},refresh).on("postgres_changes",{event:"*",schema:"public",table:"matches",filter:`tournament_id=eq.${t.id}`},refresh).subscribe();
}
async function refresh(){if(!db||!t)return;let [p,m]=await Promise.all([db.from("players").select("*").eq("tournament_id",t.id),db.from("matches").select("*").eq("tournament_id",t.id).order("match_number")]);if(p.error||m.error)throw p.error||m.error;players=p.data;matches=m.data;render()}
function stats(){let x={};players.forEach(p=>x[p.id]={played:0,wins:0,losses:0,draws:0,points:0});matches.forEach(m=>{let A=[m.a1,m.a2],B=[m.b1,m.b2];[...A,...B].forEach(id=>x[id]&&(x[id].played++));if(m.score_a===m.score_b)[...A,...B].forEach(id=>x[id]&&(x[id].draws++,x[id].points++));else{let w=m.score_a>m.score_b?A:B,l=w===A?B:A;w.forEach(id=>x[id]&&(x[id].wins++,x[id].points+=2));l.forEach(id=>x[id]&&x[id].losses++)}});return x}
function render(){
 $("mc").textContent=matches.length;$("pc").textContent=active().length;$("apps").textContent=matches.reduce((n,m)=>n+4,0);
 $("plist").innerHTML=players.map(p=>`<div class="person"><span>${esc(p.name)} <small>${p.active?"Active":"Removed"}</small></span><button class="${p.active?"warn":"alt"}" data-p="${p.id}">${p.active?"Remove":"Restore"}</button></div>`).join("");
 $("plist").querySelectorAll("button").forEach(b=>b.onclick=async()=>{let p=players.find(x=>x.id===b.dataset.p);let r=await db.from("players").update({active:!p.active}).eq("id",p.id);if(r.error)alert(r.error.message);else refresh()});
 let s=stats(),rank=players.map(p=>({...p,...s[p.id]})).filter(p=>p.active||p.played).sort((a,b)=>b.points-a.points||b.wins-a.wins||b.played-a.played);
 $("leader").innerHTML=rank.map((p,i)=>`<div class="person"><span>${i+1}. ${esc(p.name)}</span><b>${p.played} played · ${p.wins}W ${p.losses}L · ${p.points} pts</b></div>`).join("")||"No results yet.";
 $("hist").innerHTML=[...matches].reverse().map(m=>{let n=id=>players.find(p=>p.id===id)?.name||"Removed";return `<div class="match"><b>Match ${m.match_number}</b><div class="teamgrid"><span>${esc(n(m.a1))}<br>+ ${esc(n(m.a2))}</span><span>${m.score_a}–${m.score_b}</span><span>${esc(n(m.b1))}<br>+ ${esc(n(m.b2))}</span></div><button class="warn" data-del="${m.id}">Delete result</button></div>`}).join("")||"No matches yet.";
 $("hist").querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{if(confirm("Delete this match result?")){let r=await db.from("matches").delete().eq("id",b.dataset.del);if(r.error)alert(r.error.message);else refresh()}});
}
function generate(){
 let ps=active();if(ps.length<4){alert("You need at least four active players.");return}
 let partner={};matches.forEach(m=>[[m.a1,m.a2],[m.b1,m.b2]].forEach(pair=>{let k=[...pair].sort().join(":");partner[k]=(partner[k]||0)+1}));
 let count=stats(),best=null,bestScore=Infinity;
 // The next match must include every player who sat out the immediately preceding match, if feasible.
 let previous=matches.at(-1),lastSat=previous?ps.filter(p=>!ids(previous).includes(p.id)).map(p=>p.id):[];
 for(let k=0;k<3000;k++){
  let chosen=[...ps].sort(()=>Math.random()-.5).slice(0,4);
  if(lastSat.some(id=>!chosen.some(p=>p.id===id)))continue;
  let [a,b,c,d]=chosen;for(let [A,B] of [[[a,b],[c,d]],[[a,c],[b,d]],[[a,d],[b,c]]]){
   let score=Math.random()*20;
   chosen.forEach(p=>score+=(count[p.id]?.played||0)*100);
   [[A[0],A[1]],[B[0],B[1]]].forEach(pair=>score+=(partner[[...pair.map(x=>x.id)].sort().join(":")]||0)*1000);
   let prev2=matches.slice(-2);chosen.forEach(p=>{if(prev2.length===2&&prev2.every(m=>ids(m).includes(p.id)))score+=500});
   if(score<bestScore){bestScore=score;best={A,B}}
  }
 }
 if(!best){alert("Could not find a valid rotation with the current player count and history. Add a player or reset/adjust the rotation.");return}
 draft={a1:best.A[0].id,a2:best.A[1].id,b1:best.B[0].id,b2:best.B[1].id};
 let n=id=>players.find(p=>p.id===id).name;
 $("teams").innerHTML=`<div class="teamgrid"><span>${esc(n(draft.a1))}<br>+ ${esc(n(draft.a2))}</span><b>VS</b><span>${esc(n(draft.b1))}<br>+ ${esc(n(draft.b2))}</span></div>`;
 $("label").textContent=`${n(draft.a1)} + ${n(draft.a2)} vs ${n(draft.b1)} + ${n(draft.b2)}`;$("use").disabled=false;$("save").disabled=false;
 $("rotation").textContent="Rotation checked: all previous sit-outs are included in this match where possible. Shuffle again for another random draw.";
}
$("shuffle").onclick=generate;$("use").onclick=()=>{$("use").disabled=true;$("label").textContent+=" · Teams locked in. Enter score when finished."};
$("save").onclick=async()=>{if(!draft)return;let a=$("sa").value,b=$("sb").value;if(a===""||b===""||+a<0||+b<0)return alert("Enter both scores.");let r=await db.from("matches").insert({tournament_id:t.id,match_number:matches.length+1,...draft,score_a:+a,score_b:+b});if(r.error)return alert(r.error.message);draft=null;$("sa").value=$("sb").value="";$("save").disabled=true;$("use").disabled=true;await refresh()};
$("add").onclick=async()=>{let name=$("newname").value.trim();if(!name)return;if(active().some(p=>p.name.toLowerCase()===name.toLowerCase()))return alert("Player already active.");let old=players.find(p=>p.name.toLowerCase()===name.toLowerCase()),r=old?await db.from("players").update({active:true}).eq("id",old.id):await db.from("players").insert({tournament_id:t.id,name,active:true});if(r.error)alert(r.error.message);else{$("newname").value="";refresh()}};
$("connect").onclick=async()=>{let url=$("url").value.trim(),key=$("key").value.trim(),name=$("tname").value.trim()||"Matchday Tournament";try{say("Connecting…");await connect(url,key,name);localStorage.setItem(cfgKey,JSON.stringify({url,key,name}));say("Connected. Add players in the Players tab.");}catch(e){say("Connection error: "+e.message);setOn(false)}};
$("clear").onclick=()=>{localStorage.removeItem(cfgKey);$("url").value=$("key").value="";say("Saved connection removed.")};
window.addEventListener("load",async()=>{if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});let c=JSON.parse(localStorage.getItem(cfgKey)||"null");if(c){$("url").value=c.url;$("key").value=c.key;$("tname").value=c.name;try{await connect(c.url,c.key,c.name)}catch(e){say("Reconnect required: "+e.message)}}});
