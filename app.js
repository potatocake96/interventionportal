// shared data + helpers
const METRIC_LIBRARY=[
  {id:'fluency',label:'fluency',hint:'calculated wcpm using (words − 0.5×errors) ÷ minutes'},
  {id:'comprehension',label:'comprehension',hint:'understanding of the passage (0–100%)'}
];
const DEFAULT_CATEGORIES=['fluency','comprehension'];
const FLUENCY_TARGET=120; // wcpm goal used to scale into a 0–100 score

function computeFluencyScore({wordsRead=0,errors=0,timeSeconds=60}){
  const words=Math.max(0,Number(wordsRead)||0);
  const miscues=Math.max(0,Number(errors)||0);
  const seconds=Math.max(1,Number(timeSeconds)||1);
  const minutes=seconds/60;
  const wcpm=(words-(0.5*miscues))/minutes;
  const boundedWcpm=isFinite(wcpm)?Math.max(0,wcpm):0;
  const score=Math.round(Math.max(0,Math.min(100,(boundedWcpm/FLUENCY_TARGET)*100)));
  return {wcpm:Math.round(boundedWcpm),score};
}
window.computeFluencyScore=computeFluencyScore;
window.FLUENCY_TARGET=FLUENCY_TARGET;
const db={
  get(key,fallback){
    try{return JSON.parse(localStorage.getItem(key))??fallback;}catch(e){return fallback;}
  },
  set(key,value){localStorage.setItem(key,JSON.stringify(value));},
  push(key,item){const arr=db.get(key,[]); arr.push(item); db.set(key,arr); return arr;},
  uid(prefix='id'){return `${prefix}_${Math.random().toString(36).slice(2,10)}`;}
};

(function seed(){
  const SEED_VERSION='seeded_v7';
  if(localStorage.getItem(SEED_VERSION)) return;
  ['cohorts','teachers','students','baselines','sessions','surveys'].forEach(key=>localStorage.removeItem(key));
  localStorage.removeItem('currentUser');
  localStorage.removeItem('seeded_v6');
  const pad=n=>String(n).padStart(2,'0');
  const sites=[
    {id:db.uid('site'),name:'indie school – northside campus'},
    {id:db.uid('site'),name:'indie school – riverside campus'},
    {id:db.uid('site'),name:'indie school – coastview campus'}
  ];
  const makeTeacher=(name,email,siteId)=>({id:db.uid('u'),name,email,role:'teacher',cohortId:siteId});
  const teachers=[
    makeTeacher('mia lopez','mia@indie.edu',sites[0].id),
    makeTeacher('jordan nguyen','jordan@indie.edu',sites[1].id),
    makeTeacher('claire patel','claire@indie.edu',sites[2].id),
    {id:db.uid('u'),name:'isabel shaw',role:'admin',email:'admin@indie.edu'},
    {id:db.uid('u'),name:'liam frost',role:'IT',email:'it@indie.edu'}
  ];
  const nameBank={
    [sites[0].id]:['ava','mason','zoe','leo','amelia','miles','sienna','owen','harper','noah','nina','hugo'],
    [sites[1].id]:['ella','kai','ivy','seb','aria','jack','poppy','asher','luca','matilda','mila'],
    [sites[2].id]:['henry','freya','rory','eve','chloe','felix','sophia','micah','lyra','jude','lily','evan','quinn']
  };
  const cohorts=sites.map(site=>({id:site.id,name:site.name}));
  const students=[]; const baselines=[]; const sessions=[]; const surveys=[];
  const randomFluencyInputs=(start=110)=>({
    wordsRead:Math.round(start + (Math.random()*40-14)),
    errors:Math.max(0,Math.round(4+Math.random()*4-3)),
    timeSeconds:Math.round(58 + (Math.random()*24-10))
  });
  const addSessions=(student)=>{
    const baselineFluencyRaw=randomFluencyInputs(100+Math.random()*25);
    const baselineFluency=computeFluencyScore(baselineFluencyRaw);
    const baselineComprehension=Math.round(55+Math.random()*25);
    const baselineMetrics={fluency:baselineFluency.score,comprehension:baselineComprehension};
    const baselineMeta={fluency:{...baselineFluencyRaw,wcpm:baselineFluency.wcpm}};
    baselines.push({studentId:student.id,date:'2025-01-10',metrics:baselineMetrics,meta:baselineMeta});
    let lastFluencyRaw={...baselineFluencyRaw};
    let lastComp=baselineComprehension;
    const totalSessions=7+Math.floor(Math.random()*4);
    for(let week=1; week<=totalSessions; week++){
      lastFluencyRaw={
        wordsRead:Math.round(lastFluencyRaw.wordsRead + 4 + Math.random()*10 - 2),
        errors:Math.max(0,lastFluencyRaw.errors - (Math.random()>.35?1:0) + (Math.random()>.8?1:0)),
        timeSeconds:Math.max(46,Math.round(lastFluencyRaw.timeSeconds - (Math.random()*4-1)))
      };
      const fluencyScore=computeFluencyScore(lastFluencyRaw);
      lastComp=Math.round(Math.min(100,lastComp + 1 + Math.random()*4 - 0.5));
      const metrics={fluency:fluencyScore.score,comprehension:lastComp};
      const meta={fluency:{...lastFluencyRaw,wcpm:fluencyScore.wcpm}};
      const month=pad(((week+1)%9)+2);
      const day=pad(((week*4)%27)+1);
      sessions.push({id:db.uid('ss'),studentId:student.id,cohortId:student.cohortId,date:`2025-${month}-${day}`,metrics,meta});
    }
    for(let entry=0; entry<6; entry++){
      const engagement=[];
      const impact=[];
      for(let q=0;q<5;q++){
        const eVal=50+Math.random()*45-10;
        const iVal=52+Math.random()*42-14;
        engagement.push(Math.round(Math.max(10,Math.min(100,eVal))));
        impact.push(Math.round(Math.max(10,Math.min(100,iVal))));
      }
      const engagementAvg=Math.round(engagement.reduce((a,b)=>a+b,0)/engagement.length);
      const impactAvg=Math.round(impact.reduce((a,b)=>a+b,0)/impact.length);
      const month=pad((entry%9)+2);
      const day=pad((entry*4)%27 + 2);
      const notes=['ready to show this in class','keen to practise again tomorrow','need extra time with the passage','connecting well to science','confident to teach a peer'][entry%5];
      surveys.push({
        id:db.uid('sv'),
        studentId:student.id,
        cohortId:student.cohortId,
        date:`2025-${month}-${day}`,
        engagement,
        engagementAvg,
        impact,
        impactAvg,
        comment:'',
        notes
      });
    }
  };
  Object.entries(nameBank).forEach(([siteId,names])=>{
    names.forEach((name,i)=>{
      const student={id:db.uid('s'),name:name.charAt(0).toUpperCase()+name.slice(1),cohortId:siteId,categories:[...DEFAULT_CATEGORIES],tier:'Tier 3'};
      students.push(student);
      addSessions(student);
    });
  });
  db.set('cohorts',cohorts);
  db.set('teachers',teachers);
  db.set('students',students);
  db.set('baselines',baselines);
  db.set('sessions',sessions);
  db.set('surveys',surveys);
  localStorage.setItem(SEED_VERSION,'1');
})();

const Auth={
  login({email,role,cohortId}){
    const user={id:db.uid('auth'),email,role,cohortId:cohortId||null};
    db.set('currentUser',user);
    return user;
  },
  me(){return db.get('currentUser',null);},
  logout(){localStorage.removeItem('currentUser');}
};

const API={
  cohorts(){return db.get('cohorts',[]);},
  teachers(){return db.get('teachers',[]);},
  students({cohortId=null}={}){
    const all=db.get('students',[]);
    return cohortId? all.filter(s=>s.cohortId===cohortId):all;
  },
  baseline(studentId){
    return db.get('baselines',[]).find(b=>b.studentId===studentId)||null;
  },
  setBaseline(record){
    const {studentId,categories,metrics,date,meta}=record;
    const baselines=db.get('baselines',[]);
    const idx=baselines.findIndex(b=>b.studentId===studentId);
    const newBaseline={studentId,date,metrics,meta:meta||{}};
    if(idx>=0) baselines[idx]=newBaseline; else baselines.push(newBaseline);
    db.set('baselines',baselines);
    if(categories){
      const newCats=[...categories];
      const students=db.get('students',[]);
      const sIndex=students.findIndex(s=>s.id===studentId);
      if(sIndex>=0){ students[sIndex]={...students[sIndex],categories:newCats}; db.set('students',students);} }
    return newBaseline;
  },
  sessions({studentId=null,cohortId=null}={}){
    let all=db.get('sessions',[]);
    if(studentId) all=all.filter(r=>r.studentId===studentId);
    if(cohortId) all=all.filter(r=>r.cohortId===cohortId);
    return all.sort((a,b)=>a.date.localeCompare(b.date));
  },
  addStudent(payload){
    const student={id:db.uid('s'),categories:[...(payload.categories||DEFAULT_CATEGORIES)],tier:'Tier 3',...payload};
    const students=db.get('students',[]);
    students.push(student);
    db.set('students',students);
    return student;
  },
  updateStudent(id,changes){
    const students=db.get('students',[]);
    const idx=students.findIndex(s=>s.id===id);
    if(idx>=0){ students[idx]={...students[idx],...changes}; db.set('students',students); return students[idx]; }
    return null;
  },
  addSession(record){
    const session={id:db.uid('ss'),meta:record.meta||{},...record};
    db.push('sessions',session);
    return session;
  },
  addSurvey(record){
    const engagement=record.engagement||record.q||[];
    const impact=record.impact||record.subjectiveScores||[];
    const engagementAvg=typeof record.engagementAvg==='number'
      ? record.engagementAvg
      : (engagement.length? Math.round(engagement.reduce((a,b)=>a+b,0)/engagement.length):null);
    const impactAvg=typeof record.impactAvg==='number'
      ? record.impactAvg
      : (impact.length? Math.round(impact.reduce((a,b)=>a+b,0)/impact.length):null);
    const survey={
      id:db.uid('sv'),
      ...record,
      engagement,
      impact,
      engagementAvg,
      impactAvg,
      q:engagement,
      total:engagementAvg,
      notes:record.notes??record.subjective??''
    };
    db.push('surveys',survey);
    return survey;
  },
  surveys({studentId=null,cohortId=null}={}){
    let all=db.get('surveys',[]);
    if(studentId) all=all.filter(r=>r.studentId===studentId);
    if(cohortId) all=all.filter(r=>r.cohortId===cohortId);
    return all
      .sort((a,b)=>a.date.localeCompare(b.date))
      .map(normalizeSurvey);
  }
};

function normalizeSurvey(row){
  if(!row) return row;
  const engagement=row.engagement||row.q||[];
  const impact=row.impact||row.subjectiveScores||[];
  const engagementAvg=typeof row.engagementAvg==='number'
    ? row.engagementAvg
    : (typeof row.total==='number'
        ? row.total
        : (engagement.length? Math.round(engagement.reduce((a,b)=>a+b,0)/engagement.length):null));
  const impactAvg=typeof row.impactAvg==='number'
    ? row.impactAvg
    : (impact.length? Math.round(impact.reduce((a,b)=>a+b,0)/impact.length):null);
  const notes=row.notes ?? row.subjective ?? '';
  return {...row,engagement,impact,engagementAvg,impactAvg,notes};
}

function ensureAuth(roles){
  const me=Auth.me();
  if(!me){ location.href='index.html'; return null; }
  if(roles && !roles.includes(me.role)){ alert('Insufficient permissions'); history.back(); return null; }
  const nameTag=document.getElementById('userName');
  if(nameTag) nameTag.textContent=(me.email||'user')+' • '+me.role;
  document.querySelectorAll('[data-role]').forEach(el=>{
    const allowed=(el.getAttribute('data-role')||'').split(',').map(r=>r.trim()).filter(Boolean);
    el.style.display=(!allowed.length || allowed.includes(me.role))?'':'none';
  });
  return me;
}

function navActive(id){
  const link=document.getElementById(id);
  if(!link) return;
  link.classList.add('active');
  const menu=link.closest('.nav-menu');
  if(menu){
    const trigger=menu.querySelector('.menu-trigger');
    if(trigger){
      const label=(link.getAttribute('data-label')||link.textContent||'menu').trim();
      trigger.textContent=label;
      trigger.setAttribute('aria-label',label+' menu');
    }
  }
}

function metricValue(row,key){ return (row?.metrics||{})[key] ?? null; }
function metricAverage(metrics){
  const values=Object.values(metrics||{}).filter(v=>typeof v==='number');
  return values.length? Math.round(values.reduce((a,b)=>a+b,0)/values.length):0;
}
function overallFrom(row){ return metricAverage(row?.metrics||{}); }
function selectedMetricInfo(ids){
  return METRIC_LIBRARY.filter(m=>ids.includes(m.id));
}

document.addEventListener('DOMContentLoaded',()=>{
  document.querySelectorAll('.nav-toggle').forEach(toggle=>{
    const nav=toggle.closest('.nav');
    if(!nav) return;
    const links=nav.querySelector('.nav-links');
    const close=()=>{
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded','false');
    };
    toggle.addEventListener('click',e=>{
      e.preventDefault();
      const willOpen=!nav.classList.contains('open');
      nav.classList.toggle('open',willOpen);
      toggle.setAttribute('aria-expanded',willOpen?'true':'false');
      if(willOpen){ links?.querySelector('a')?.focus(); }
    });
    document.addEventListener('click',e=>{ if(!nav.contains(e.target)) close(); });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape') close(); });
  });
});
