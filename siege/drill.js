// Drive the same mixer and contact timing as the battle, with manual camera orbit.
export function practiceRoom($,reset){
  const run=[['疾行','run',1.7],['冲刺','dash',1.3]]
  const attack=[['横斩','cut',.329],['反斩','back',.318],['旋身斩','spin',.5],
    ['收势','idle',.43],['蓄力','hold',.72],['劈山','cleave',.46],['挑月','rise',.52],['横断千军','spin',.52],['收势','idle',.44],['架刀','parry',.57],['见切反斩','riposte',.53],['踏空坠','vault',.82],['回稳','idle',.45]]
  const hit=[['受击','hit',.36],['回稳','idle',.35],['重击','heavy',.49],['回稳','idle',.65]]
  const sets=[[...run,...attack,...hit],run,attack,hit]
  const buttons=[...$('dojo').querySelectorAll('.choices button')]
  let index=0,step=0,elapsed=0,slow=false,action
  function select(n){
    index=n;step=elapsed=0;action=null;reset()
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)))
  }
  buttons.forEach((b,n)=>b.onclick=()=>select(n))
  $('slow').onclick=()=>{
    slow=!slow
    $('slow').setAttribute('aria-pressed',String(slow))
    $('slow').textContent=slow?'恢复原速':'慢放'
  }
  function sample(dt){
    dt*=slow?.36:1
    elapsed+=dt
    const list=sets[index]
    if(elapsed>=list[step][2]){
      elapsed-=list[step][2]
      step=(step+1)%list.length;action=null
    }
    const [title,name,duration]=list[step],u=elapsed/duration
    if($('dojoName').textContent!==title)$('dojoName').textContent=title
    const speed=name==='run'?7.91:name==='dash'?9.55:0
    const hit=name==='hit'||name==='heavy'?{heavy:name==='heavy',u}:null
    if(!speed&&!hit&&name!=='idle'){
      if(!action)action={name,duration,ex:['劈山','挑月','横断千军'].includes(title)}
      action.t=elapsed
    }
    return {dt,speed,hit,action}
  }
  return {sample,select}
}
