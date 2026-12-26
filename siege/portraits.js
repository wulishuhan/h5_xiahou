import soldiers from './art/legion.png'
import awakening from './art/awakening.png'

const cast=[
  ['hero','朔狼','魏境游骑','赤绡系故乡，孤刀照雪关。','连斩','贴身自动挥刀。长按蓄力劈地，再点两次接挑月与横断千军。','瞬闪','金光亮起时翻滚，点按回身斩。躲过应渊落雷还能引雷破阵。','#ffb76e'],
  ['grunt','枯骨卫','朽甲刀盾','盔中已无血肉，仍听得见故国的鼓声。','围杀','持盾步卒从两翼逼近，贴身后一起拔刀。','破阵','引到一处，长按蓄力，接回旋斩清出退路。','#a5ead1'],
  ['runner','青翎','夜行双刃','铃声落地，刀已绕到身后。','追袭','她的双刀比步卒先到。转身赶路时，留意背后的红圈。','迎击','反向滑动突袭，优先击倒双刀兵恢复气血。','#67ebe5'],
  ['sentinel','镇岳','金面戟卫','不退半步，是他临终前最后一道军令。','贯阵','长戟锁定一条直线，隔着前排也能刺中你。','侧闪','红带出现后横移绕背，或用踏空坠打断蓄力。','#ffc160'],
  ['reaver','裂山','断锁斧将','炉火烧断了枷锁，也烧尽了他的名字。','重斧','横扫覆盖正面，下一击改为定点重劈。看清红色扇面与圆圈。','截击','横扫绕后，重劈撤出落点。也可以贴身架刀，借力反斩。','#ff7751']
]

export function fieldGuide($){
  const atlas='url("'+soldiers+'")',hero='url("'+awakening+'")'
  const book=$('fieldGuide'),list=$('castList'),card=$('sighting'),cut=$('finisher')
  const seen=new Set()
  let choice=0,cardTime=0,cutTime=0
  const style=(node,i)=>{
    node.classList.toggle('protagonist',i===0)
    node.style.backgroundImage=i===0?hero:atlas
    node.style.backgroundPosition=i===0?'23% center':((i-1)%2?'100%':'0%')+' '+(i>2?'100%':'0%')
    node.style.setProperty('--tint',cast[i][8])
  }
  cut.querySelector('i').style.backgroundImage=hero
  function select(i){
    choice=(i+cast.length)%cast.length
    const [,title,role,verse,first,a,second,b,col]=cast[choice]
    style($('characterArt'),choice)
    book.style.setProperty('--tint',col)
    $('characterName').textContent=title
    $('characterRole').textContent=role
    $('characterVerse').textContent=verse
    $('characterLore').innerHTML='<dt>'+first+'</dt><dd>'+a+'</dd><dt>'+second+'</dt><dd>'+b+'</dd>'
    for(const [j,btn] of [...list.children].entries())btn.setAttribute('aria-pressed',String(j===choice))
  }
  cast.forEach(([,name],i)=>{
    const btn=document.createElement('button')
    btn.type='button';btn.className='inkPortrait';btn.title=name
    btn.setAttribute('aria-label',name)
    style(btn,i);btn.onclick=()=>select(i);list.append(btn)
  })
  function open(){
    $('menu').hidden=true;book.hidden=false;select(0)
    $('closeFieldGuide').focus({preventScroll:true})
  }
  function close(){
    book.hidden=true;$('menu').hidden=false
    if(location.hash==='#cast')history.replaceState(null,'',location.pathname+location.search)
  }
  $('closeFieldGuide').onclick=close
  $('castOpen').onclick=open
  const contact=(foes)=>{
    const i=[4,3,2,1].find(j=>!seen.has(j)&&foes.some(f=>f.type===cast[j][0]))
    if(!i)return
    seen.add(i)
    style(card.querySelector('i'),i)
    card.style.setProperty('--tint',cast[i][8])
    card.querySelector('b').textContent=cast[i][1]
    card.querySelector('small').textContent=cast[i][2]
    card.querySelector('span').textContent=['','聚敌后蓄力横扫','迎面突袭，先断追兵','横移避开戟锋','绕开斧面再反击'][i]
    cardTime=2.55;card.hidden=false
  }
  function unleash(name,kind){
    cut.querySelector('b').textContent=name
    cut.style.setProperty('--tint',['#ffba58','#8cfaff','#ecb8ff'][kind])
    cutTime=.61;cut.hidden=false
  }
  function tick(dt){
    if(cardTime>0){
      cardTime-=dt
      card.hidden=cardTime<=0||cutTime>0
      const k=Math.min(1,(2.55-cardTime)*6,cardTime*4)
      card.style.opacity=k;card.style.transform='translateX('+(-84*(1-k)**2)+'px)'
    }
    if(cutTime>0){
      cutTime-=dt
      const u=1-Math.max(0,cutTime)/.61
      cut.hidden=cutTime<=0
      cut.style.opacity=Math.min(1,u*9,(1-u)*4)
      cut.style.transform='translateX('+(-190*(1-u)**9+95*u**8)+'px)'
      cut.style.setProperty('--zoom',1.14-.14*Math.sqrt(u))
      cut.style.setProperty('--sweep',u*140+'%')
    }
  }
  function reset(){seen.clear();cardTime=cutTime=0;card.hidden=cut.hidden=true}
  return {open,close,contact,tick,unleash,reset,key(e){
    if(book.hidden)return false
    if(e.code==='Escape')close()
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();select(choice+(e.code==='ArrowRight'?1:-1))}
    return true
  }}
}
