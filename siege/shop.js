import sheet from './art/armory.png'
const $=id=>document.getElementById(id)
const key='jinyeguan.armory.1'
const stock=[
  [
    ['雁翎刀',0,'攻击 26','攻守均衡，第三刀横扫周身。'],
    ['霜牙',160,'攻击 32','冰刃破甲，普攻命中额外获得 3 点怒气。'],
    ['红莲',380,'攻击 39','刀身淬火，第三刀额外造成 22 点伤害。']
  ],[
    ['边军甲',0,'气血 100','轻便的皮甲，气力每秒恢复 14 点。'],
    ['云鳞甲',140,'气血 126','滚翻后迅速调整呼吸，气力每秒恢复 20 点。'],
    ['金猊铠',340,'气血 158','重甲护身，受到的伤害降低 20%。']
  ],[
    ['焚天',0,'范围 7 步　伤害 150','旋身挥出烈焰刀环，击退周围的敌人。'],
    ['狼奔',180,'范围 10 步　伤害 175','突进撕裂沿途敌人，命中后恢复 15 点气血。'],
    ['霆落',360,'全场　伤害 195','天雷击中全场敌人，使鬼王短暂眩晕。']
  ]
]
function read(){
  try{
    const s=JSON.parse(localStorage.getItem(key))
    if(s&&Number.isSafeInteger(s.coins)&&s.coins>=0&&Array.isArray(s.owned)&&
       Array.isArray(s.gear)&&s.gear.length===3&&s.gear.every((n,i)=>Number.isInteger(n)&&n>=0&&n<3&&s.owned.includes(i*3+n)))return s
  }catch{}
  return {coins:200,gear:[0,0,0],owned:[0,3,6]}
}
export function armory(preview){
  const save=read()
  let tab=0,choice=0,volatile=false
  const tabs=Array.from($('tabs').children)
  document.styleSheets[0].insertRule('.icon{background-image:url("'+sheet+'")}',document.styleSheets[0].cssRules.length)
  function icon(i){return (i%3)*50+'% '+Math.floor(i/3)*50+'%'}
  function sync(){
    document.querySelectorAll('.coins').forEach(el=>el.textContent=save.coins)
    $('skillIcon').style.backgroundPosition=icon(save.gear[2]+6)
    $('skillName').textContent=stock[2][save.gear[2]][0]
  }
  function write(){
    try{localStorage.setItem(key,JSON.stringify(save));volatile=false}catch{volatile=true}
    sync()
  }
  function show(i,n=save.gear[i],msg=''){
    tab=i;choice=n
    tabs.forEach((el,k)=>el.setAttribute('aria-selected',String(k===i)))
    $('items').replaceChildren()
    stock[i].forEach(([name,cost],k)=>{
      const b=document.createElement('button')
      b.setAttribute('aria-pressed',String(k===n));b.className='tile'
      const status=k===save.gear[i]?'已装备':save.owned.includes(i*3+k)?'已拥有':'铜钱 '+cost
      b.innerHTML='<i class="icon" style="background-position:'+icon(i*3+k)+'"></i><b>'+name+'</b><small class="'+(save.gear[i]===k?'on':'')+'">'+status+'</small>'
      b.onclick=()=>show(i,k)
      $('items').appendChild(b)
    })
    const [name,cost,stat,desc]=stock[i][n]
    const on=save.gear[i]===n,owns=save.owned.includes(i*3+n),poor=!owns&&save.coins<cost
    $('previewLabel').textContent=(i===2?'演武':'试装')+' · '+name
    $('stat').textContent=i!==2&&!on?stock[i][save.gear[i]][2]+'　→　'+stat:stat
    $('effect').textContent=desc
    $('trial').hidden=i!==2
    $('buy').disabled=on||poor
    $('buy').textContent=on?'已装备':owns?'装备':poor?'铜钱不足':'购买并装备 · '+cost
    $('buyMsg').textContent=volatile?'浏览器限制存档，仅本次有效':msg||(poor?'还差 '+(cost-save.coins)+' 铜钱，出战可得':on?'当前装备 · 出战生效':owns?'随时可换回已拥有的装备':'购买后保存在此浏览器')
    const gear=save.gear.slice()
    gear[i]=n
    preview(gear,i===2?n:null)
  }
  $('buy').onclick=()=>{
    const code=tab*3+choice,cost=stock[tab][choice][1]
    if(!save.owned.includes(code)){
      if(save.coins<cost)return
      save.coins-=cost
      save.owned.push(code)
    }
    save.gear[tab]=choice
    write();show(tab,choice,'已装备 · '+stock[tab][choice][0])
  }
  tabs.forEach((b,i)=>b.onclick=()=>show(i))
  $('trial').onclick=()=>show(tab,choice)
  sync()
  return {
    open:()=>show(0),
    earn(n){save.coins+=n;write()},
    get gear(){return save.gear.slice()},
    get hp(){return [100,126,158][save.gear[1]]},
    get attack(){return [26,32,39][save.gear[0]]},
    get skill(){return stock[2][save.gear[2]][0]}
  }
}
