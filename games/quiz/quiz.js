/* Le Grand DÃ©fi â€” logique du jeu. Les contenus viennent de data/quiz.json (schÃ©ma quiz@1). */
NuageGames.boot('data/quiz.json', function (D) {
(function(){
'use strict';

/* =====================================================================
   1. DONNÃ‰ES : catÃ©gories et questions (chargÃ©es depuis data/quiz.json)
   ===================================================================== */
const CATS=D.categoryDefs;
const DEFIS=D.challenges;
const LEVEL_NAMES=D.levelNames;
/* [catÃ©gorie, sous-thÃ¨me, sujet, contenu adulte (0/1), [questions du niveau 1 au niveau 10 : [question, rÃ©ponse, explication?]]] */
const RAW=(function(){
  const m=new Map();
  D.questions.forEach(function(q){
    if(!m.has(q.subjectId))m.set(q.subjectId,[q.category,q.subtopic,q.subject,q.adult?1:0,[]]);
    m.get(q.subjectId)[4].push(q.explanation?[q.question,q.answer,q.explanation]:[q.question,q.answer]);
  });
  return Array.from(m.values());
})();
/* =====================================================================
   2. CONSTRUCTION ET CONTRÔLE DE LA BASE
   ===================================================================== */
const SUBJECTS=[],QBYID=new Map(),SUBJBYID=new Map(),WARN=[];
(function build(){
  const texts=new Set(),catIds=new Set(CATS.map(c=>c.id));
  RAW.forEach((r,si)=>{
    const cat=r[0],sub=r[1],subject=r[2],adult=!!r[3],list=r[4];
    if(!catIds.has(cat)||!Array.isArray(list)){WARN.push('Sujet ignoré : '+subject);return}
    const sid=cat+'-'+String(si+1).padStart(2,'0');
    const s={id:sid,cat:cat,sub:sub,subject:subject,adult:adult,qs:{}};
    list.forEach((it,i)=>{
      const level=i+1,q=String(it&&it[0]||'').trim(),a=String(it&&it[1]||'').trim(),e=String(it&&it[2]||'').trim();
      const id=sid+'-'+String(level).padStart(2,'0');
      if(level>10||!q||!a){WARN.push('Question sans réponse ignorée : '+id);return}
      if(QBYID.has(id)||texts.has(q)){WARN.push('Doublon ignoré : '+id);return}
      texts.add(q);
      const obj={id:id,cat:cat,sub:sub,subject:subject,subjectId:sid,level:level,q:q,a:a,e:e};
      s.qs[level]=obj;QBYID.set(id,obj);
    });
    if(Object.keys(s.qs).length){SUBJECTS.push(s);SUBJBYID.set(sid,s)}
  });
  if(WARN.length)console.warn('[Le Grand Défi] contrôles de la base :',WARN);
})();
const catById=id=>CATS.find(c=>c.id===id)||CATS[0];

/* =====================================================================
   3. OUTILS : stockage, sons, voix, divers
   ===================================================================== */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* texte affiché : espaces insécables devant « ? ! : ; » et dans les guillemets */
const txt=s=>esc(s).replace(/« /g,'«\u00a0').replace(/ (?=[»?!:;])/g,'\u00a0');
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const plural=(n,w)=>n+' '+w+(n>1?'s':'');

const store={
  mem:{},
  ok:(function(){try{localStorage.setItem('__gd','1');localStorage.removeItem('__gd');return true}catch(e){return false}})(),
  get(k){try{const v=this.ok?localStorage.getItem(k):this.mem[k];return v?JSON.parse(v):null}catch(e){return null}},
  set(k,v){const s=JSON.stringify(v);try{if(this.ok){localStorage.setItem(k,s);return true}}catch(e){}this.mem[k]=s;return false},
  del(k){try{if(this.ok)localStorage.removeItem(k)}catch(e){}delete this.mem[k]}
};

let ac=null;
function tone(f,d,type,vol,delay){
  if(!st.settings.sound)return;
  try{
    ac=ac||new (window.AudioContext||window.webkitAudioContext)();
    if(ac.state==='suspended')ac.resume();
    const o=ac.createOscillator(),g=ac.createGain(),t0=ac.currentTime+(delay||0);
    o.type=type||'sine';o.frequency.value=f;
    g.gain.setValueAtTime(vol||.12,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+d);
    o.connect(g);g.connect(ac.destination);o.start(t0);o.stop(t0+d+.02);
  }catch(e){}
}
const sfx={
  click(){tone(660,.05,'triangle',.06)},
  tick(){tone(900,.05,'square',.04)},
  reveal(){tone(392,.12,'triangle',.12);tone(587,.22,'triangle',.12,.12)},
  ok(){[523,659,784,1047].forEach((f,i)=>tone(f,.22,'triangle',.14,i*.09))},
  ko(){tone(220,.3,'sawtooth',.09);tone(165,.4,'sawtooth',.09,.18)},
  win(){[523,659,784,659,784,1047].forEach((f,i)=>tone(f,.28,'triangle',.15,i*.14))}
};
const speechOK=()=>('speechSynthesis' in window)&&typeof SpeechSynthesisUtterance!=='undefined';
function speak(text,cb){
  let done=false;
  const fin=()=>{if(!done){done=true;if(cb)cb()}};
  if(!st.settings.voice||!speechOK()){setTimeout(fin,Math.max(2500,text.length*55));return}
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';u.rate=.95;
    const v=speechSynthesis.getVoices().find(x=>/^fr/i.test(x.lang));if(v)u.voice=v;
    u.onend=fin;u.onerror=fin;speechSynthesis.speak(u);
    setTimeout(fin,Math.max(6000,text.length*130));
  }catch(e){setTimeout(fin,3000)}
}
function stopSpeech(){try{if(speechOK())speechSynthesis.cancel()}catch(e){}}

let toastT=null;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),2200)}
function modal(html){$('#mbox').innerHTML=html;$('#modal').classList.add('show')}
function closeModal(){$('#modal').classList.remove('show')}
function confetti(){NuageGames.confetti(['#ffb703','#19d3f3','#6a2fe8','#fff'],60)}

/* =====================================================================
   4. CONFIGURATION DES MODES
   ===================================================================== */
const MODES={
  classique:{name:'Classique',icon:'🏆',desc:'2 à 8 joueurs · premier à atteindre le score cible',min:2,max:8},
  rapide:{name:'Rapide',icon:'⚡',desc:'10 questions, puis classement final',min:1,max:8},
  soiree:{name:'Soirée',icon:'🎉',desc:'Catégories fun, défis bonus et paris entre joueurs',min:2,max:8},
  famille:{name:'Famille',icon:'👨‍👩‍👧',desc:'Questions accessibles, sans contenu adulte, difficulté limitable',min:1,max:8},
  voiture:{name:'Voiture',icon:'🚗',desc:'Mains libres : gros caractères et lecture vocale automatique',min:0,max:0}
};
const FUN_CATS=CATS.filter(c=>c.fun).map(c=>c.id);
const RAPIDE_N=10,CAR_DELAY=15;

/* =====================================================================
   5. ÉTAT
   ===================================================================== */
const st={
  settings:Object.assign({sound:true,voice:true,big:false},store.get('gd_settings')||{}),
  setup:Object.assign({mode:'classique',cats:CATS.map(c=>c.id),target:50,timer:false,maxDiff:6,players:['Joueur 1','Joueur 2']},store.get('gd_setup')||{}),
  game:null,
  screen:'home',
  from:'home'
};
let car={run:false,token:0,used:[],n:0,timer:null};
let timerId=null;

/* =====================================================================
   6. SAUVEGARDE
   ===================================================================== */
const saveSettings=()=>store.set('gd_settings',st.settings);
const saveSetup=()=>store.set('gd_setup',st.setup);
function saveGame(){if(st.game&&!st.game.over)store.set('gd_save',st.game)}
function validGame(g){
  try{
    if(!g||typeof g!=='object'||g.over)return false;
    if(!MODES[g.mode]||!Array.isArray(g.players)||!g.players.length||!Array.isArray(g.order)||!g.order.length)return false;
    if(!g.players.every(p=>p&&typeof p.name==='string'&&Number.isFinite(p.score)))return false;
    if(!g.order.every(i=>Number.isInteger(i)&&i>=0&&i<g.players.length))return false;
    if(!Array.isArray(g.cats)||!Array.isArray(g.used))return false;
    if(g.cur&&!SUBJBYID.has(g.cur))return false;
    if(g.qid&&!QBYID.has(g.qid))return false;
    if(['question','reveal'].includes(g.phase)&&!g.qid)return false;
    if(['subject','level'].includes(g.phase)&&!g.cur)return false;
    return ['subject','level','question','reveal','ranking'].includes(g.phase);
  }catch(e){return false}
}
function loadGame(){const g=store.get('gd_save');if(validGame(g))return g;if(g)store.del('gd_save');return null}
const markSeen=id=>{const s=store.get('gd_seen')||[];if(!s.includes(id)){s.push(id);store.set('gd_seen',s.slice(-2000))}};

/* =====================================================================
   7. JOUEURS ET SCORES
   ===================================================================== */
const curIdx=g=>g.order[g.pos%g.order.length];
const curPlayer=g=>g.players[curIdx(g)];
function leaders(g,idxs){
  const list=idxs||g.players.map((_,i)=>i);
  const m=Math.max.apply(null,list.map(i=>g.players[i].score));
  return list.filter(i=>g.players[i].score===m);
}
function ranking(g){
  const arr=g.players.map((p,i)=>({i:i,name:p.name,score:p.score})).sort((a,b)=>b.score-a.score||a.i-b.i);
  let rank=0,prev=null;
  arr.forEach((x,k)=>{if(x.score!==prev){rank=k+1;prev=x.score}x.rank=rank});
  return arr;
}
function addPoints(g,idx,pts){
  const n=Math.floor(Number(pts));
  if(!Number.isFinite(n)||n<0||n>20||!g.players[idx])return;
  g.players[idx].score+=n;
}

/* =====================================================================
   8. MOTEUR DE JEU
   ===================================================================== */
const adultOK=g=>!(g.mode==='famille'||g.mode==='voiture');
const maxLevel=g=>(g.mode==='famille'||g.mode==='voiture')?Math.min(10,Math.max(1,g.maxDiff||10)):10;
const allowedSubjects=g=>SUBJECTS.filter(s=>g.cats.includes(s.cat)&&(adultOK(g)||!s.adult));
function availLevels(g,s,used){
  const u=used||g.used,m=maxLevel(g),out=[];
  for(let l=1;l<=m;l++){const q=s.qs[l];if(q&&q.a&&!u.includes(q.id))out.push(l)}
  return out;
}
const subjectsWithQuestions=(g,used)=>allowedSubjects(g).filter(s=>availLevels(g,s,used).length);
function countQuestions(mode,catId,maxDiff){
  const fake={mode:mode,maxDiff:maxDiff,cats:[catId],used:[]};
  return allowedSubjects(fake).reduce((n,s)=>n+availLevels(fake,s).length,0);
}
function pickSubject(g,excludeId,used){
  let c=subjectsWithQuestions(g,used).filter(s=>s.id!==excludeId);
  if(!c.length)return null;
  const rec=g.recent||[],last=rec.length?SUBJBYID.get(rec[rec.length-1]):null;
  const seen=store.get('gd_seen')||[];
  let pref=c.filter(s=>!rec.includes(s.id)&&(!last||s.cat!==last.cat));
  if(!pref.length)pref=c.filter(s=>!rec.includes(s.id));
  if(!pref.length)pref=c;
  /* préfère les sujets dont on a vu le moins de questions lors des parties précédentes */
  const score=s=>availLevels(g,s,used).filter(l=>seen.includes(s.qs[l].id)).length;
  const min=Math.min.apply(null,pref.map(score));
  return rnd(pref.filter(s=>score(s)===min));
}

function newGame(){
  const S=st.setup,m=MODES[S.mode];
  const n=S.players.length;
  const g={
    mode:S.mode,cats:S.cats.slice(),target:S.target,timer:!!S.timer,maxDiff:S.maxDiff,
    players:S.players.map(nm=>({name:nm,score:0,joker:1})),
    order:S.players.map((_,i)=>i),pos:0,qCount:0,used:[],recent:[],
    cur:null,level:null,qid:null,phase:'subject',step:'',closed:false,bets:{},defi:null,last:null,
    sd:false,sdRounds:0,tieRounds:0,msg:'',over:false,reason:''
  };
  if(n<m.min||n>m.max)return null;
  return g;
}
function startTurn(){
  const g=st.game;
  g.cur=null;g.level=null;g.qid=null;g.step='';g.closed=false;g.bets={};g.defi=null;
  const s=pickSubject(g);
  if(!s){endGame('Toutes les questions disponibles pour ces catégories ont été posées.');return}
  g.cur=s.id;
  go('subject');
}
function rerollSubject(){
  const g=st.game,p=curPlayer(g);
  if(g.phase!=='subject'||p.joker<1)return;
  const s=pickSubject(g,g.cur);
  if(!s){toast('Aucun autre sujet disponible');return}
  p.joker--;g.cur=s.id;
  sfx.reveal();render();saveGame();
}
function chooseLevel(l){
  const g=st.game;
  if(g.phase!=='level')return;
  const s=SUBJBYID.get(g.cur),q=s&&s.qs[l];
  if(!q||!q.a||g.used.includes(q.id)||l>maxLevel(g)){toast('Ce niveau n\'est pas disponible');render();return}
  g.level=l;g.qid=q.id;g.used.push(q.id);markSeen(q.id);
  g.recent=(g.recent||[]).concat(s.id).slice(-4);
  g.bets={};g.tEnd=Date.now()+30000;
  go('question');
}
function showAnswer(){
  const g=st.game;
  if(g.phase!=='question'||!g.qid)return;
  stopTimer();sfx.reveal();
  g.step='judge';g.last=null;
  go('reveal');
}
function judge(correct){
  const g=st.game;
  if(g.phase!=='reveal'||g.step!=='judge'||g.closed)return;
  const q=QBYID.get(g.qid),idx=curIdx(g),name=g.players[idx].name;
  const res={name:name,pts:0,bets:[],defi:0,correct:!!correct};
  if(correct){res.pts=q.level;addPoints(g,idx,res.pts)}
  {const k=correct?'ok':'ko',m={};m[k]=1;m[k+'@'+catById(q.cat).name]=1;if(correct)m['^niveau']=q.level;g.players[idx].stats=NuageGames.tally(g.players[idx].stats,m)}
  if(g.mode==='soiree'){
    Object.keys(g.bets).forEach(k=>{
      const bi=+k;
      if(bi===idx||!g.players[bi])return;
      if((g.bets[k]==='y')===!!correct){addPoints(g,bi,1);res.bets.push(g.players[bi].name)}
    });
  }
  g.last=res;
  correct?sfx.ok():sfx.ko();
  if(g.mode==='soiree'&&correct&&Math.random()<.4){g.step='defi';g.defi=rnd(DEFIS);render();saveGame();return}
  endTurn();
}
function defiResult(ok){
  const g=st.game;
  if(g.phase!=='reveal'||g.step!=='defi'||g.closed)return;
  if(ok){addPoints(g,curIdx(g),2);g.last.defi=2;sfx.ok()}
  endTurn();
}
function endTurn(){
  const g=st.game;
  if(g.closed)return;
  g.closed=true;g.qCount++;g.pos++;
  g.msg='';
  if(checkEnd(g)){endGame();return}
  go('ranking');flyPoints(g);
}
/* Les points gagnés s'envolent jusqu'au score du joueur, qui ne change qu'à leur arrivée */
function flyPoints(g){
  const L=g.last,from=$('#main .gain'),chips=[...document.querySelectorAll('#board .chip')],i=L?g.players.findIndex(p=>p.name===L.name):-1,chip=chips[i];
  if(!from||!chip||!L.pts||NuageGames.calm())return;
  chip.scrollIntoView({block:'nearest',inline:'center'});
  const b=chip.querySelector('b'),a=from.getBoundingClientRect(),z=b.getBoundingClientRect(),n=Math.min(L.pts,6),end=b.textContent;
  b.textContent=g.players[i].score-L.pts-(L.defi||0);chip.classList.remove('up');
  for(let k=0;k<n;k++){
    const s=document.createElement('i');s.className='fly';s.setAttribute('aria-hidden','true');
    s.style.left=a.left+a.width/2-13+'px';s.style.top=a.top+a.height/2-13+'px';document.body.appendChild(s);
    const x=z.left+z.width/2-a.left-a.width/2,y=z.top+z.height/2-a.top-a.height/2,side=(k%2?1:-1)*(30+k*9);
    s.animate([{transform:'scale(0)',opacity:0},{transform:'translate('+side+'px,-24px) scale(1.2)',opacity:1,offset:.3},{transform:'translate('+x+'px,'+y+'px) scale(.6)',opacity:1}],
      {duration:650,delay:350+k*70,easing:'ease-in-out',fill:'both'}).onfinish=function(){s.remove();if(k===n-1){b.textContent=end;chip.classList.add('up')}};
  }
}
function checkEnd(g){
  const n=g.order.length;
  if(g.mode==='rapide'){
    if(g.qCount<RAPIDE_N)return false;
    if(!g.sd){
      const lead=leaders(g);
      if(lead.length===1)return true;
      g.sd=true;g.order=lead.slice();g.pos=0;g.sdRounds=0;g.msg='Égalité ! Mort subite entre les joueurs à égalité.';
      return false;
    }
    if(g.pos%g.order.length===0){
      g.sdRounds++;
      const lead=leaders(g,g.order);
      if(lead.length===1)return true;
      if(g.sdRounds>=5)return true;
      g.order=lead.slice();g.pos=0;g.msg='Toujours à égalité… on continue !';
    }
    return false;
  }
  if(g.pos%n===0){
    const best=Math.max.apply(null,g.players.map(p=>p.score));
    if(best>=g.target){
      if(leaders(g).length===1)return true;
      g.tieRounds++;
      if(g.tieRounds>=5)return true;
      g.msg='Égalité en tête : une manche supplémentaire est jouée !';
    }
  }
  return false;
}
function endGame(reason){
  const g=st.game;
  g.over=true;g.reason=reason||'';g.phase='victory';
  store.del('gd_save');
  const pts={},extra={};
  g.players.forEach(p=>{pts[p.name]=p.score;extra[p.name]=p.stats||{}});
  NuageGames.saveGame('quiz',pts,extra);
  go('victory');
  NuageGames.mesure.fin();
}
function nextTurn(){
  const g=st.game;
  if(g.phase!=='ranking')return;
  startTurn();
}
function replay(){
  const old=st.game;
  const g=newGame();
  if(!g){go('players');return}
  g.players.forEach((p,i)=>{if(old&&old.players[i])p.name=old.players[i].name});
  st.game=g;NuageGames.mesure.debut(g.players.length);saveGame();startTurn();
}

/* =====================================================================
   9. MODE VOITURE (automatique, sans toucher l'écran)
   ===================================================================== */
function carGame(){return {mode:'voiture',cats:st.setup.cats.slice(),maxDiff:st.setup.maxDiff,used:car.used,recent:car.recent||[]}}
function carStart(){
  car={run:true,token:car.token+1,used:[],recent:[],n:0,timer:null,view:{t:'Prêt ?',q:'Le jeu démarre…',a:'',c:''}};
  go('car');
  carNext();
}
function carStop(){
  car.run=false;car.token++;clearInterval(car.timer);stopSpeech();
}
function carNext(){
  if(!car.run)return;
  const tk=car.token,g=carGame();
  let s=pickSubject(g,null,car.used);
  if(!s){
    car.run=false;car.view={t:'Terminé',q:'Toutes les questions ont été posées.',a:'',c:''};
    renderCar();speak('Toutes les questions ont été posées. Merci d\'avoir joué !');return;
  }
  const levels=availLevels(g,s,car.used),
        target=Math.min(maxLevel(g),1+Math.floor(car.n/2)%maxLevel(g)),
        level=levels.reduce((b,l)=>Math.abs(l-target)<Math.abs(b-target)?l:b,levels[0]),
        q=s.qs[level],cat=catById(s.cat);
  car.used.push(q.id);car.recent=(car.recent||[]).concat(s.id).slice(-4);car.n++;
  car.view={t:cat.name+' · '+s.subject+' · niveau '+level,q:q.q,a:'',c:''};
  renderCar();
  speak(cat.name+'. '+s.subject+'. Niveau '+level+'. '+q.q,function(){
    if(tk!==car.token)return;
    let left=CAR_DELAY;
    car.view.c=left;renderCar();
    car.timer=setInterval(function(){
      if(tk!==car.token){clearInterval(car.timer);return}
      left--;car.view.c=left;renderCar();
      if(left>0&&left<=3)sfx.tick();
      if(left<=0){
        clearInterval(car.timer);
        car.view.a=q.a;car.view.c='';renderCar();sfx.reveal();
        speak('La réponse est : '+q.a+'.',function(){
          if(tk!==car.token)return;
          setTimeout(function(){if(tk===car.token)carNext()},2500);
        });
      }
    },1000);
  });
}
function renderCar(){
  if(st.screen!=='car')return;
  const v=car.view||{};
  $('#main').innerHTML='<div class="car big-txt">'+
    '<div class="ct">'+esc(v.t||'')+'</div>'+
    '<div class="cq">'+esc(v.q||'')+'</div>'+
    (v.c!==''&&v.c!==undefined?'<div class="cn">'+esc(v.c)+'</div>':'')+
    (v.a?'<div class="ca">'+esc(v.a)+'</div>':'')+
    '<button class="btn alt" data-act="carStop" style="margin-top:24px;min-height:70px;font-size:1.3rem">Arrêter</button></div>';
}

/* =====================================================================
   10. NAVIGATION ET INTERFACE
   ===================================================================== */
const SETUP_FLOW=['home','mode','config','cats','players'];
const GAME_SCREENS=['subject','level','question','reveal','ranking'];
function stopTimer(){if(timerId){clearInterval(timerId);timerId=null}}
function go(screen){
  stopTimer();
  if(screen!=='car'&&car.run)carStop();
  if(screen==='settings'&&st.screen!=='settings')st.from=st.screen;
  st.screen=screen;
  const g=st.game;
  if(g&&GAME_SCREENS.includes(screen)){g.phase=screen;saveGame()}
  render();
  window.scrollTo(0,0);
}
function inGame(){return st.game&&!st.game.over&&GAME_SCREENS.includes(st.screen)}
function render(){
  const f=VIEWS[st.screen]||VIEWS.home;
  $('#main').innerHTML=f();
  $('#main').firstElementChild&&$('#main').firstElementChild.classList.add('scr');
  document.body.classList.toggle('big-txt',!!st.settings.big);
  $('#btnSound').classList.toggle('mute',!st.settings.sound);$('#btnSound').setAttribute('aria-pressed',st.settings.sound);
  const back=$('#btnBack');
  const canBack=SETUP_FLOW.includes(st.screen)||st.screen==='settings'||st.screen==='level';
  back.hidden=!canBack;
  renderBoard();
  if(st.screen==='question'&&st.game&&st.game.timer)startTimer(st.game.tEnd||(Date.now()+30000));
}
function renderBoard(){
  const b=$('#board'),g=st.game;
  if(!g||g.over||!GAME_SCREENS.includes(st.screen)){b.innerHTML='';return}
  const cur=st.screen==='ranking'?g.order[g.pos%g.order.length]:curIdx(g);
  b.innerHTML=g.players.map((p,i)=>'<div class="chip'+(i===cur?' on':'')+(st.screen==='ranking'&&g.last&&g.last.name===p.name&&g.last.pts?' up':'')+'">'+NuageGames.avatar(p.name)+'<span>'+esc(p.name)+'</span><b>'+p.score+'</b></div>').join('');
}
function startTimer(end){
  stopTimer();
  const expired=end<=Date.now();let lastR=31;
  timerId=setInterval(function(){
    const r=Math.max(0,Math.ceil((end-Date.now())/1000)),e=$('#tm');
    if(r!==lastR){lastR=r;if(r<=5&&r>0)sfx.tick()}
    if(e){e.textContent=r;e.style.setProperty('--r',r/30);e.classList.toggle('low',r<=5&&r>0);
      if(r<=0){e.classList.add('done');e.textContent='0'}}
    if(r<=0){stopTimer();if(!expired){sfx.ko();toast('Temps écoulé !')}}
  },250);
}
function rankingHTML(g,hl){
  const rk=ranking(g),max=Math.max(1,g.mode==='rapide'?Math.max.apply(null,rk.map(x=>x.score)):g.target);
  return rk.map(x=>'<div class="rk'+(x.rank===1&&x.score?' me':'')+'"><div class="p">'+x.rank+'</div>'+NuageGames.avatar(x.name)+'<div class="n">'+esc(x.name)+
    '<i style="width:'+Math.min(100,Math.round(x.score/max*100))+'%"></i></div><div class="s">'+x.score+'</div></div>').join('');
}
const badge=(c,t)=>'<span class="badge" style="--c:'+c+'">'+t+'</span>';

const VIEWS={
  home(){
    const sv=loadGame(),total=SUBJECTS.reduce((n,s)=>n+Object.keys(s.qs).length,0);
    let resume='';
    if(sv){resume='<button class="btn blue" data-act="resume">Reprendre la partie ('+esc(MODES[sv.mode].name)+' · '+plural(sv.qCount,'question')+')</button>'}
    return '<div class="hello"><div class="logo"><h1>Le Grand <br>Défi</h1></div>'+
      '<p class="sub">Évalue tes connaissances de 1 à 10, puis relève le défi !<br>Plus le niveau est haut, plus tu gagnes de points.</p>'+
      resume+
      '<button class="btn" data-act="new">Nouvelle partie</button>'+
      '<button class="btn alt" data-act="rules">Comment jouer</button>'+
      '<p class="info" style="margin-top:14px">'+total+' questions · '+CATS.length+' catégories · 1 seul téléphone pour tous</p></div>';
  },
  mode(){
    return '<div><h2>Choisis un mode de jeu</h2><p class="sub">Tu pourras régler les options ensuite</p><div class="modes">'+
      Object.keys(MODES).map(k=>'<button class="mode" data-act="pickMode" data-v="'+k+'"><span class="e">'+NuageGames.icon(MODES[k].icon)+'</span><div><b>'+MODES[k].name+'</b><span>'+MODES[k].desc+'</span></div></button>').join('')+
      '</div></div>';
  },
  config(){
    const S=st.setup,m=S.mode,seg=(key,vals,fmt)=>'<div class="seg">'+vals.map(v=>'<button class="'+(S[key]===v?'on':'')+'" data-act="set" data-k="'+key+'" data-v="'+v+'">'+(fmt?fmt(v):v)+'</button>').join('')+'</div>';
    let o='';
    if(m==='classique'||m==='soiree'||m==='famille')o+='<div class="opt"><div><b>Score à atteindre</b><small>Premier à ce nombre de points</small></div>'+seg('target',[30,50,80])+'</div>';
    if(m==='rapide')o+='<div class="opt"><div><b>Partie de '+RAPIDE_N+' questions</b><small>Égalité : mort subite</small></div></div>';
    if(m==='famille'||m==='voiture')o+='<div class="opt"><div><b>Difficulté maximale</b><small>Niveaux de 1 à '+S.maxDiff+' seulement</small></div>'+seg('maxDiff',[3,5,7,10])+'</div>';
    if(m!=='voiture')o+='<div class="opt"><div><b>Chronomètre de 30 s</b><small>Pour répondre à chaque question</small></div><button class="sw '+(S.timer?'on':'')+'" data-act="toggleTimer" aria-label="Chronomètre"></button></div>';
    if(m==='voiture')o+='<div class="opt"><div><b>Lecture vocale</b><small>Questions et réponses lues à voix haute</small></div><button class="sw '+(st.settings.voice?'on':'')+'" data-act="voice" aria-label="Lecture vocale"></button></div>'+
      '<p class="info" style="margin-top:12px">Le jeu pose une question, laisse '+CAR_DELAY+' secondes pour répondre, donne la réponse puis enchaîne tout seul. Le conducteur n\'a rien à toucher.'+(speechOK()?'':' <b>La synthèse vocale n\'est pas disponible sur cet appareil : le texte reste affiché.</b>')+'</p>';
    return '<div><h2>'+NuageGames.icon(MODES[m].icon)+' Mode '+MODES[m].name+'</h2><p class="sub">'+MODES[m].desc+'</p><div class="card">'+o+'</div><button class="btn" data-act="toCats">Choisir les catégories</button></div>';
  },
  cats(){
    const S=st.setup,m=S.mode;
    const total=CATS.filter(c=>S.cats.includes(c.id)).reduce((n,c)=>n+countQuestions(m,c.id,S.maxDiff),0);
    const need=m==='rapide'?RAPIDE_N:10;
    return '<div><h2>Catégories autorisées</h2><p class="sub">Touche une catégorie pour l\'activer ou la désactiver</p>'+
      '<div class="row"><button class="btn alt" data-act="catsAll" style="min-height:44px">Toutes</button><button class="btn alt" data-act="catsNone" style="min-height:44px">Aucune</button><button class="btn alt" data-act="catsFun" style="min-height:44px">Fun</button></div>'+
      '<div class="cats">'+CATS.map(c=>{const n=countQuestions(m,c.id,S.maxDiff);return '<button class="cat'+(S.cats.includes(c.id)?' on':'')+'" style="--c:'+c.color+'" data-act="toggleCat" data-v="'+c.id+'"><span class="i">'+NuageGames.icon(c.icon)+'</span><b>'+esc(c.name)+'</b><small>'+n+' questions</small></button>'}).join('')+'</div>'+
      '<p class="info" style="margin-top:12px">'+total+' questions disponibles'+(total<need?', il en faut au moins '+need:'')+'</p>'+
      '<button class="btn" data-act="'+(m==='voiture'?'carGo':'toPlayers')+'"'+(total<need?' disabled':'')+'>'+(m==='voiture'?'Démarrer la route':'Saisir les joueurs')+'</button></div>';
  },
  players(){
    const S=st.setup,m=MODES[S.mode],P=S.players;
    return '<div><h2>Qui joue ?</h2><p class="sub">'+(m.min===m.max?m.min:m.min+' à '+m.max)+' joueurs ou équipes</p><div class="card plist">'+
      P.map((nm,i)=>'<div class="prow">'+(isDefault(nm)?'<span class="num">'+(i+1)+'</span>':NuageGames.avatar(nm))+'<input data-in="'+i+'" value="'+esc(nm)+'" maxlength="16" aria-label="Nom du joueur '+(i+1)+'" autocomplete="off">'+
        (P.length>m.min?'<button class="ib" data-act="delP" data-v="'+i+'" aria-label="Retirer">✕</button>':'')+'</div>').join('')+
      (P.length<m.max?'<button class="btn alt" data-act="addP" style="min-height:46px">＋ Ajouter un joueur</button>':'')+
      '</div>'+savedPlayers()+'<button class="btn" data-act="start"'+(P.length<m.min?' disabled':'')+'>Lancer la partie</button></div>';
  },
  subject(){
    const g=st.game,s=SUBJBYID.get(g.cur),c=catById(s.cat),p=curPlayer(g);
    const alt=pickAltExists(g);
    return '<div><p class="who">'+NuageGames.avatar(p.name)+'<span>Au tour de <b>'+esc(p.name)+'</b></span></p>'+
      (g.msg?'<p class="info" style="margin-bottom:8px">'+esc(g.msg)+'</p>':'')+
      '<div class="subj" style="--c:'+c.color+'"><div class="big">'+NuageGames.icon(c.icon)+'</div><div class="cn">'+esc(c.name)+'</div><div class="sn">'+txt(s.subject)+'</div><div class="st">'+esc(s.sub)+'</div></div>'+
      '<button class="btn" data-act="toLevel">Choisir mon niveau</button>'+
      '<button class="btn alt" data-act="joker"'+(p.joker>0&&alt?'':' disabled')+'>Joker : changer de sujet'+(p.joker>0?'':' (utilisé)')+'</button></div>';
  },
  level(){
    const g=st.game,s=SUBJBYID.get(g.cur),c=catById(s.cat),av=availLevels(g,s),p=curPlayer(g);
    let b='';
    for(let l=1;l<=10;l++)b+='<button style="--n:'+l+'" data-act="level" data-v="'+l+'"'+(av.includes(l)?'':' disabled')+'>'+l+'<span>'+LEVEL_NAMES[l-1]+'</span><small>+'+l+' pt'+(l>1?'s':'')+'</small></button>';
    return '<div><p class="who"><b>'+esc(p.name)+'</b>, évalue tes connaissances</p>'+
      '<div class="center">'+badge(c.color,NuageGames.icon(c.icon)+' '+txt(s.subject))+'</div>'+
      '<p class="sub" style="margin-bottom:0">Plus tu montes, plus la bonne réponse rapporte.</p>'+
      '<div class="lv">'+b+'</div></div>';
  },
  question(){
    const g=st.game,q=QBYID.get(g.qid),c=catById(q.cat),p=curPlayer(g);
    let bets='';
    if(g.mode==='soiree'&&g.players.length>1){
      bets='<div class="card center"><b>Paris</b><p class="info">Parie sur la réussite de '+esc(p.name)+' : +1 point si tu as raison</p><div class="bets">'+
        g.players.map((x,i)=>i===curIdx(g)?'':'<button class="'+(g.bets[i]||'')+'" data-act="bet" data-v="'+i+'">'+esc(x.name)+' : '+(g.bets[i]==='y'?'réussit':g.bets[i]==='n'?'échoue':'aucun pari')+'</button>').join('')+'</div></div>';
    }
    return '<div><p class="who"><b>'+esc(p.name)+'</b> · niveau '+q.level+' · <b>'+q.level+' pt'+(q.level>1?'s':'')+'</b></p>'+
      '<div class="qcard"><div class="badges">'+badge(c.color,NuageGames.icon(c.icon)+' '+esc(c.name))+badge('#6a2fe8','Niveau '+q.level+' · '+LEVEL_NAMES[q.level-1])+'</div>'+
      '<div class="qt">'+txt(q.q)+'</div>'+(g.timer?'<div class="tm" id="tm">30</div>':'')+'</div>'+
      bets+
      '<button class="btn" data-act="reveal">Révéler la réponse</button>'+
      (speechOK()?'<button class="btn alt" data-act="read" style="min-height:46px">Lire la question</button>':'')+'</div>';
  },
  reveal(){
    const g=st.game,q=QBYID.get(g.qid),p=curPlayer(g);
    let tail='';
    if(g.step==='defi'){
      tail='<div class="defi">'+NuageGames.icon('🎉')+' Défi bonus (+2 pts)<br><br>'+esc(g.defi||'')+'</div><div class="row"><button class="btn ok" data-act="defi" data-v="1">Relevé</button><button class="btn ko" data-act="defi" data-v="0">Raté</button></div>';
    }else{
      tail='<p class="who">'+esc(p.name)+' a-t-il bien répondu ?</p><div class="row"><button class="btn ok" data-act="judge" data-v="1">Bonne réponse<br><small>+'+q.level+' pt'+(q.level>1?'s':'')+'</small></button><button class="btn ko" data-act="judge" data-v="0">Mauvaise<br><small>0 point</small></button></div>';
    }
    const last=g.last&&g.step==='defi'?'<p class="info">+'+g.last.pts+' pts pour '+esc(g.last.name)+(g.last.bets.length?' · paris gagnés : '+esc(g.last.bets.join(', ')):'')+'</p>':'';
    return '<div>'+(g.step==='defi'?'':'<div class="dark" aria-hidden="true"></div>')+'<div class="ans'+(g.step==='defi'?' seen':'')+'"><div><small>La réponse était</small><b>'+txt(q.a)+'</b>'+(q.e?'<p>'+txt(q.e)+'</p>':'')+'</div></div>'+
      '<div class="recall"><small>La question était</small><p>'+txt(q.q)+'</p></div>'+last+tail+'</div>';
  },
  ranking(){
    const g=st.game,L=g.last,nextIdx=g.order[g.pos%g.order.length];
    let res='';
    if(L){
      res='<div class="card center">'+(L.correct?'<b class="gain">+'+L.pts+'</b><b>'+esc(L.name)+' marque '+L.pts+' point'+(L.pts>1?'s':'')+'</b>':'<b>'+esc(L.name)+' ne marque rien</b>')+
        (L.defi?'<p class="info">Défi relevé : +'+L.defi+' pts</p>':'')+(L.bets.length?'<p class="info">Paris gagnés (+1) : '+esc(L.bets.join(', '))+'</p>':'')+'</div>';
    }
    return '<div><h2>Classement</h2><p class="sub">'+(g.mode==='rapide'?'Question '+Math.min(g.qCount,RAPIDE_N)+' / '+RAPIDE_N:'Premier à '+g.target+' points')+(g.sd?' · mort subite':'')+'</p>'+res+
      (g.msg?'<p class="info" style="margin:6px 0">'+esc(g.msg)+'</p>':'')+
      rankingHTML(g,null)+
      '<button class="btn" data-act="next">Au tour de '+esc(g.players[nextIdx].name)+'</button></div>';
  },
  victory(){
    const g=st.game,w=leaders(g),names=w.map(i=>g.players[i].name);
    setTimeout(function(){if(st.screen==='victory'){sfx.win();confetti()}},150);
    return '<div class="victory"><div class="win">'+w.map(i=>NuageGames.avatar(g.players[i].name)).join('')+'</div><h2>'+(names.length>1?'Égalité parfaite !':'Victoire !')+'</h2>'+
      '<h1 style="font-size:clamp(1.8rem,7vw,3rem);margin:6px 0 4px">'+esc(names.join(' & '))+'</h1>'+
      '<p class="sub">'+(names.length>1?'Ils se partagent la première place avec ':'avec ')+g.players[w[0]].score+' points'+(g.reason?'<br>'+esc(g.reason):'')+'</p>'+
      rankingHTML(g,null)+
      '<div class="actions"></div><button class="btn" data-act="replay">Rejouer (mêmes joueurs)</button>'+
      '<button class="btn alt" data-act="new">Nouvelle configuration</button>'+
      '<button class="btn alt" data-act="homeNow">Accueil</button></div>';
  },
  settings(){
    const S=st.settings,seen=(store.get('gd_seen')||[]).length;
    return '<div><h2>Paramètres</h2><div class="card">'+
      '<div class="opt"><div><b>Sons</b><small>Bruitages et chronomètre</small></div><button class="sw '+(S.sound?'on':'')+'" data-act="sound" aria-label="Sons"></button></div>'+
      '<div class="opt"><div><b>Lecture vocale</b><small>'+(speechOK()?'Mode voiture et bouton « Lire »':'Non disponible sur cet appareil')+'</small></div><button class="sw '+(S.voice?'on':'')+'" data-act="voice" aria-label="Lecture vocale"></button></div>'+
      '<div class="opt"><div><b>Grands caractères</b><small>Texte plus lisible partout</small></div><button class="sw '+(S.big?'on':'')+'" data-act="big" aria-label="Grands caractères"></button></div>'+
      '<div class="opt"><div><b>Questions déjà vues</b><small>'+seen+' mémorisées (les nouvelles sont privilégiées)</small></div><span class="seg"><button data-act="resetSeen">Effacer</button></span></div>'+
      '<div class="opt"><div><b>Sauvegarde</b><small>'+(store.ok?'Enregistrée sur cet appareil':'Stockage indisponible : mémoire temporaire')+'</small></div><span class="seg"><button data-act="delSave">Supprimer</button></span></div>'+
      '</div><button class="btn alt" data-act="avis">Une idée, un bug ?</button><button class="btn" data-act="back">Retour</button></div>';
  },
  car(){return '<div class="car"></div>'}
};
/* Joueurs déjà enregistrés sur l'appareil (tous jeux confondus), absents de la liste */
function savedPlayers(){
  const P=st.setup.players,full=P.length>=MODES[st.setup.mode].max&&!P.some(isDefault);
  const o=NuageGames.roster().filter(p=>!P.some(n=>n.trim().toLowerCase()===p.n.toLowerCase()));
  return o.length&&!full?'<div class="ng-saved"><p>Joueurs enregistrés</p>'+o.map(p=>'<button type="button" data-act="savedP" data-v="'+esc(p.n)+'">'+NuageGames.avatar(p.n)+'＋ '+esc(p.n)+'</button>').join('')+'</div>':'';
}
const isDefault=n=>/^\s*(joueur \d+)?\s*$/i.test(n);
function pickAltExists(g){
  const cand=subjectsWithQuestions(g).filter(s=>s.id!==g.cur);
  return cand.length>0;
}

/* =====================================================================
   11. ÉVÉNEMENTS
   ===================================================================== */
function uniqueNames(arr){
  const seen={};
  return arr.map((n,i)=>{
    let nm=String(n||'').trim().slice(0,16)||('Joueur '+(i+1)),base=nm,k=2;
    while(seen[nm.toLowerCase()])nm=base.slice(0,13)+' '+(k++);
    seen[nm.toLowerCase()]=1;return nm;
  });
}
function confirmHome(){
  if(inGame()){
    modal('<h2>Quitter la partie ?</h2><p class="sub">Elle est sauvegardée : tu pourras la reprendre depuis l\'accueil.</p><button class="btn" data-act="homeNow">Oui, retour à l\'accueil</button><button class="btn alt" data-act="closeModal">Continuer à jouer</button>');
  }else go('home');
}
function act(a,d){
  if(a!=='sound')sfx.click();
  const S=st.setup,g=st.game;
  switch(a){
    case 'closeModal':closeModal();break;
    case 'home':confirmHome();break;
    case 'homeNow':closeModal();if(st.game&&st.game.over)st.game=null;go('home');break;
    case 'back':{
      if(st.screen==='settings'){go(st.from&&!['settings','car'].includes(st.from)?st.from:'home');break}
      if(st.screen==='level'){go('subject');break}
      const i=SETUP_FLOW.indexOf(st.screen);
      if(i>0)go(SETUP_FLOW[i-1]);else if(i===0)location.href='index.html';   /* comme la flèche des autres jeux */
      break;
    }
    case 'settings':if(st.screen!=='settings')go('settings');break;
    case 'avis':NuageGames.avis();break;
    case 'sound':st.settings.sound=!st.settings.sound;saveSettings();render();break;
    case 'voice':st.settings.voice=!st.settings.voice;saveSettings();render();break;
    case 'big':st.settings.big=!st.settings.big;saveSettings();render();break;
    case 'resetSeen':store.del('gd_seen');toast('Historique effacé');render();break;
    case 'delSave':store.del('gd_save');if(st.game&&!st.game.over)st.game=null;toast('Sauvegarde supprimée');render();break;
    case 'rules':modal('<h2>Comment jouer</h2><p style="line-height:1.5;margin:8px 0 14px">1. Un sujet est tiré pour le joueur actif.<br>2. Il évalue ses connaissances de <b>1 à 10</b>.<br>3. Une question de ce niveau exact est posée.<br>4. La réponse est révélée, les autres valident.<br>5. Bonne réponse = autant de points que le niveau. Mauvaise = 0.<br>6. Chaque joueur a un <b>joker</b> pour changer de sujet, une fois par partie.<br><br>Un seul téléphone suffit : passez-le à chaque tour !</p><button class="btn" data-act="closeModal">Compris</button>');break;
    case 'new':closeModal();go('mode');break;
    case 'resume':{
      const sv=loadGame();
      if(!sv){toast('Aucune partie à reprendre');go('home');break}
      st.game=sv;
      if(sv.phase==='question')sv.tEnd=Date.now()+30000;
      go(sv.phase);
      break;
    }
    case 'pickMode':
      S.mode=d.v;
      if(d.v==='soiree')S.cats=FUN_CATS.slice();
      else if(S.cats.length<CATS.length&&d.v!=='soiree'&&S.cats.length===FUN_CATS.length)S.cats=CATS.map(c=>c.id);
      if(d.v==='famille'&&S.maxDiff>7)S.maxDiff=7;
      if(d.v==='voiture'&&S.maxDiff<3)S.maxDiff=5;
      if(d.v==='classique'&&S.target<30)S.target=50;
      saveSetup();go('config');break;
    case 'set':S[d.k]=+d.v;saveSetup();render();break;
    case 'toggleTimer':S.timer=!S.timer;saveSetup();render();break;
    case 'toCats':go('cats');break;
    case 'toggleCat':S.cats=S.cats.includes(d.v)?S.cats.filter(x=>x!==d.v):S.cats.concat(d.v);saveSetup();render();break;
    case 'catsAll':S.cats=CATS.map(c=>c.id);saveSetup();render();break;
    case 'catsNone':S.cats=[];saveSetup();render();break;
    case 'catsFun':S.cats=FUN_CATS.slice();saveSetup();render();break;
    case 'toPlayers':{
      const m=MODES[S.mode];
      if(S.players.every(isDefault)&&NuageGames.group().length)S.players=NuageGames.group().slice();   /* dernier groupe, quel que soit le jeu */
      while(S.players.length<m.min)S.players.push('Joueur '+(S.players.length+1));
      if(S.players.length>m.max)S.players=S.players.slice(0,m.max);
      go('players');break;
    }
    case 'carGo':carStart();break;
    case 'carStop':carStop();go('home');break;
    case 'addP':if(S.players.length<MODES[S.mode].max){S.players.push('Joueur '+(S.players.length+1));saveSetup();render()}break;
    case 'savedP':{   /* prend la place d'un « Joueur 1 » non renommé, sinon s'ajoute */
      const i=S.players.findIndex(isDefault);
      if(i>=0)S.players[i]=d.v;else if(S.players.length<MODES[S.mode].max)S.players.push(d.v);
      saveSetup();render();break;
    }
    case 'delP':if(S.players.length>MODES[S.mode].min){S.players.splice(+d.v,1);saveSetup();render()}break;
    case 'start':{
      const m=MODES[S.mode];
      S.players=uniqueNames(S.players).map(NuageGames.addPlayer);saveSetup();NuageGames.setGroup(S.players);
      if(S.players.length<m.min||S.players.length>m.max){toast('Nombre de joueurs invalide');break}
      const ng=newGame();
      if(!ng){toast('Configuration invalide');break}
      st.game=ng;NuageGames.mesure.debut(ng.players.length);saveGame();startTurn();break;
    }
    case 'joker':rerollSubject();break;
    case 'toLevel':if(g&&g.phase==='subject')go('level');break;
    case 'level':chooseLevel(+d.v);break;
    case 'bet':{
      const i=+d.v;if(!g||g.phase!=='question'||!g.players[i]||i===curIdx(g))break;
      const c=g.bets[i];
      if(!c)g.bets[i]='y';else if(c==='y')g.bets[i]='n';else delete g.bets[i];
      saveGame();render();break;
    }
    case 'read':{const q=QBYID.get(g.qid);if(q)speak(q.q);break}
    case 'reveal':showAnswer();break;
    case 'judge':judge(d.v==='1');break;
    case 'defi':defiResult(d.v==='1');break;
    case 'next':nextTurn();break;
    case 'replay':replay();break;
  }
}
document.addEventListener('click',function(e){
  if(e.target.id==='modal'){closeModal();return}
  const b=e.target.closest('[data-act]');
  if(!b||b.disabled)return;
  act(b.dataset.act,b.dataset);
});
document.addEventListener('input',function(e){
  const i=e.target.dataset&&e.target.dataset.in;
  if(i===undefined)return;
  st.setup.players[+i]=e.target.value;
  saveSetup();
});
window.addEventListener('pagehide',function(){stopSpeech();saveGame()});
document.addEventListener('visibilitychange',function(){if(document.hidden)saveGame()});

/* =====================================================================
   12. DÉMARRAGE
   ===================================================================== */
if(!Array.isArray(st.setup.cats)||!st.setup.cats.every(c=>CATS.some(x=>x.id===c)))st.setup.cats=CATS.map(c=>c.id);
if(!Array.isArray(st.setup.players)||!st.setup.players.length)st.setup.players=['Joueur 1','Joueur 2'];
if(!MODES[st.setup.mode])st.setup.mode='classique';
NuageGames.playerCss();
render();
})();
}, 'questions');
