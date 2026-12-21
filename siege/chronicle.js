// Lines are keyed to the battle just cleared, so jumping to a battle never implies a previous victory.
export const journal=[
 ['落雪驿 · 家书','阿萤在信里画了三盏灯。第三盏熄灭前，我得找到她。'],
 ['断魂桥 · 桥下','霜獠脚下压着半截灯芯。上面还缠着阿萤的红线。'],
 ['赤旗营 · 军报','营里没有俘虏。名册上的三百盏魂灯，全送进了烬夜关。'],
 ['烬夜关 · 空城','鬼王的面甲落地，里面只剩一张纸符。是谁在操纵它？'],
 ['青篁道 · 笛声','竹林里响起三短一长。是阿萤在吹我们儿时的暗号。'],
 ['沉舟渡 · 残舟','铁螯守着一船空灯。船头刻着六个字，灯熄，人归，不渡。'],
 ['熔铁谷 · 锁链','炉中烧的不是兵器。每根锁链都拴着一盏还在跳动的灯。'],
 ['焚灯寺 · 遗言','烬禅临终只说了一句，斩断龙锁，别伤了灯里的人。'],
 ['葬剑陵 · 刻痕','我拔出父亲的断刀。刀背上，三百道刻痕正逐一亮起。'],
 ['无明殿 · 归灯','应渊垂首，龙锁尽碎。三百人踏雪归来。阿萤举起最后一盏灯。']
]
export function warTale($){
  const panel=$('verse'),book=$('chronicle')
  let left=0
  const show=(i,seconds)=>{
    const [title,text]=journal[i]
    panel.firstElementChild.textContent=title
    panel.lastElementChild.textContent=text
    panel.hidden=false;left=seconds
  }
  book.querySelector('ol').innerHTML=journal.map(([title,line],i)=>'<li><b>'+title+'</b><p data-line="'+i+'">'+line+'</p></li>').join('')
  $('readStory').onclick=()=>{
    Array.from(book.querySelectorAll('p')).forEach((el,i)=>{
      const unlocked=i===0||!$('marchGrid').children[i].querySelector('em').hidden
      el.textContent=unlocked?journal[i][1]:'攻破此关后可读'
      el.classList.toggle('unread',!unlocked)
    })
    book.hidden=false
  }
  const close=()=>book.hidden=true
  $('closeStory').onclick=close
  return {show,close,reset(){left=0;panel.hidden=true},tick(dt){
    if(left<=0)return
    left-=dt;panel.hidden=left<=0;panel.style.opacity=Math.min(1,Math.max(0,left*3))
  }}
}
