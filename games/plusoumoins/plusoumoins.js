let T = {};  /* chargé depuis data/plusoumoins.json */
let th,seq,i,streak=0,best=+localStorage.getItem("pm_best")||0,locked=false,player="";
const who=NuageGames.who([...document.querySelectorAll("[data-who]")]);
const $=id=>document.getElementById(id);
const show=id=>["home","play","over"].forEach(s=>$(s).classList.toggle("hide",s!==id));
/* les années s'affichent sans séparateur de milliers (thème « format: year ») */
const fmt=v=>T[th].f==="year"?String(v):v.toLocaleString("fr-FR");
$("r").textContent=best;
$("themes").onclick=e=>{const b=e.target.closest("button");if(b)start(b.dataset.k)};
const shuffle = a => NuageGames.shuffle(a.slice());
function start(k){th=k;player=who.name();seq=shuffle(T[k].d);i=0;streak=0;$("s").textContent=0;show("play");render(false)}
function render(){
  const X=T[th],a=seq[i],b=seq[i+1];
  $("thq").textContent=X.t;
  $("an").textContent=a[0];$("av").textContent=fmt(a[1]);$("au").textContent=X.u;
  $("bn").textContent=b[0];$("bv").textContent="?";$("bv").className="val q";$("bu").textContent="";
  $("qq").innerHTML=`<b>${b[0]}</b> ${X.q} <b>${a[0]}</b> ?`;
  $("act").classList.remove("hide");locked=false;
}
function guess(more){
  if(locked)return;locked=true;
  const a=seq[i],b=seq[i+1];
  $("bv").textContent=fmt(b[1]);$("bv").className="val";$("bu").textContent=T[th].u;
  const ok=b[1]===a[1]||(b[1]>a[1])===more;
  $("B").classList.remove("flash-ok","flash-ko");void $("B").offsetWidth;$("B").classList.add(ok?"flash-ok":"flash-ko");
  $("act").classList.add("hide");
  setTimeout(()=>{
    if(ok){streak++;$("s").textContent=streak;if(streak>best){best=streak;localStorage.setItem("pm_best",best);$("r").textContent=best}
      i++;if(i+1>=seq.length){const last=seq[i];seq=[last,...shuffle(T[th].d.filter(x=>x!==last))];i=0}render()}
    else{NuageGames.session("plusoumoins").add(player,{m:1,ok:streak,"^record":streak});$("fs").textContent=streak;$("msg").textContent=streak===0?"Dommage, pas de chance !":streak>=best&&streak>0?"🏆 Nouveau record !":"Bien joué, essaie de battre ton record.";show("over")}
  },1300);
}
$("more").onclick=()=>guess(true);$("less").onclick=()=>guess(false);
$("again").onclick=()=>start(th);$("menu").onclick=()=>show("home");
NuageGames.panel({rules:'Choisis un thème. Pour chaque duel, devine si le second élément a une valeur plus grande ou plus petite que le premier. Chaque bonne réponse prolonge ta série ; ton record est conservé sur cet appareil.'});
NuageGames.boot('data/plusoumoins.json', function(d){
  d.themes.forEach(function(th){ T[th.key] = { t: th.title, q: th.question, u: th.unit, f: th.format, d: th.items.map(function(i){ return [i.name, i.value]; }) }; });
  $("themes").innerHTML=Object.keys(T).map(k=>`<button data-k="${k}">${T[k].t}</button>`).join("");
}, 'themes');
