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
function start(k){th=k;player=who.name();seq=shuffle(T[k].d);i=0;streak=0;$("s").textContent=0;heat();show("play");render()}
/* Plus la série est longue, plus la piste chauffe */
const heat=()=>{const h=streak>=10?3:streak>=5?2:streak>=3?1:0;document.body.dataset.heat=h;$("word").textContent=["Série","Ça chauffe","En feu","Brûlant"][h];
  if(streak)NuageGames.fx($("streak"),[{transform:"scale("+(1.25+h*.15)+")"},{transform:"none"}],320);
  if([3,5,10].includes(streak))NuageGames.confetti(["#ff8a3d","#ffe14d","#1fd6b5"],10+h*8)};
function render(){
  const X=T[th],a=seq[i],b=seq[i+1];
  {const [e,...n]=X.t.split(" ");$("thq").innerHTML=NuageGames.icon(e)+NuageGames.esc(n.join(" "))}
  $("an").textContent=a[0];$("av").textContent=fmt(a[1]);$("au").textContent=X.u;
  $("bn").textContent=b[0];$("bv").textContent="?";$("bv").className="val q";$("bu").textContent="";
  $("qq").textContent=X.q;$("qq").setAttribute("aria-label",b[0]+" "+X.q+" "+a[0]+" ?");
  $("A").className="side a";$("B").className="side b";
  $("act").classList.remove("off");locked=false;
}
function guess(more){
  if(locked)return;locked=true;
  const a=seq[i],b=seq[i+1];
  $("bv").className="val";$("bu").textContent=T[th].u;NuageGames.tap(12);
  /* le nombre défile jusqu'à sa valeur, les deux barres montrent l'écart ; le verdict tombe ensuite */
  const all=T[th].d.map(x=>x[1]),lo=T[th].f==="year"?Math.min(...all):Math.min(0,...all),hi=T[th].f==="year"?Math.max(...all):Math.max(a[1],b[1]),part=v=>Math.max(.03,(v-lo)/((hi-lo)||1));
  $("A").style.setProperty("--v",part(a[1]));$("B").style.setProperty("--v",part(b[1]));$("A").classList.add("bars");$("B").classList.add("bars");
  const dec=(String(b[1]).split(".")[1]||"").length,pw=Math.pow(10,dec);
  NuageGames.roll(T[th].f==="year"?lo:0,b[1],600,v=>{$("bv").textContent=fmt(Math.round(v*pw)/pw)});
  const ok=b[1]===a[1]||(b[1]>a[1])===more;
  $("act").classList.add("off");
  setTimeout(()=>{$("B").classList.add(ok?"ok":"ko");if(!ok)NuageGames.tap([40,40,40])},620);
  setTimeout(()=>{
    if(ok){streak++;$("s").textContent=streak;if(streak>best){best=streak;localStorage.setItem("pm_best",best);$("r").textContent=best}
      i++;if(i+1>=seq.length){const last=seq[i];seq=[last,...shuffle(T[th].d.filter(x=>x!==last))];i=0}heat();render();
      /* la carte du bas monte prendre la place de celle du haut */
      NuageGames.fx($("A"),[{transform:"translateY(105%)"},{transform:"none"}],260);NuageGames.fx($("B"),[{transform:"translateY(60%)",opacity:0},{transform:"none",opacity:1}],260)}
    else{NuageGames.session("plusoumoins").add(player,{m:1,ok:streak,"^record":streak});$("fs").textContent=streak;$("msg").textContent=streak===0?"Dommage, pas de chance !":streak>=best&&streak>0?"Nouveau record !":"Bien joué, essaie de battre ton record.";show("over");if(streak&&streak>=best)NuageGames.confetti(["#1fd6b5","#ff8a3d","#fff"])}
  },1700);
}
$("more").onclick=()=>guess(true);$("less").onclick=()=>guess(false);
$("again").onclick=()=>start(th);$("menu").onclick=()=>{document.body.dataset.heat=0;show("home")};
NuageGames.panel({rules:{
    but:"Faire la plus longue série de bonnes réponses.",
    pas:[
      ["","Choisis un thème."],
      ["","Pour chaque duel, devine si le second élément a une valeur plus grande ou plus petite que le premier."],
      ["","Chaque bonne réponse prolonge ta série ; ton record est conservé sur cet appareil."]
    ]
  }});
NuageGames.boot('data/plusoumoins.json', function(d){
  d.themes.forEach(function(th){ T[th.key] = { t: th.title, q: th.question, u: th.unit, f: th.format, d: th.items.map(function(i){ return [i.name, i.value]; }) }; });
  $("themes").innerHTML=Object.keys(T).map(k=>`<button data-k="${k}"><span aria-hidden="true">${NuageGames.icon(T[k].t.split(" ")[0])}</span>${T[k].t.split(" ").slice(1).join(" ")}</button>`).join("");
}, 'themes');
