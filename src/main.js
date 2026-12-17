import {createIcons,createElement,Keyboard,Download,Upload,Clapperboard,Maximize,Minimize,StepBack,StepForward,Play,Pause,ChevronDown,Repeat,MoveRight,Timer,Scan,Box,RotateCcw,LayoutGrid,X,Check} from 'lucide'
import {ember,normalizeSkin,loadImage,canvas} from './skin.js'
import {stage} from './stage.js'
import {clips as finished,rehearsals,sourceTime,editTime,progress} from './motion.js'
import {download} from './export.js'

const $=id=>document.getElementById(id)
const all=s=>[...document.querySelectorAll(s)]
const pressed=(b,on)=>b.setAttribute('aria-pressed',on)
const clamp=(n,max)=>Math.max(0,Math.min(n,max))
const icon=(type,name)=>createElement(type,{class:'lucide lucide-'+name,'aria-hidden':'true'})
const timecode=t=>{
  const n=Math.round(t*100)
  return '00:'+String(Math.floor(n/100)).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
createIcons({icons:{Keyboard,Download,Upload,Clapperboard,Maximize,StepBack,StepForward,Play,ChevronDown,Repeat,MoveRight,Timer,Scan,Box,RotateCcw,LayoutGrid,X}})

let toastTimer
function notice(message) {
  $('notice').textContent=message
  $('notice').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('notice').hidden=true,3600)
}
const view=$('view'),editor=$('editor'),timeline=$('timeline'),output=$('output')
const grid=document.querySelector('.grid-floor')
let clips=rehearsals
let studio,clip=clips[0],seconds=0,playing=false,speed=1,loop=true
let frameRequest,lastTime,poster=true,exporting=null,importing=false
const duration=()=>clip.times[2]
const rawCamera=()=>clip.rail?'匀速跟拍':['bat','blade','cartwheel'].includes(clip.id)?'进出摇镜':'固定机位'
const modal=()=>document.querySelector('dialog[open]')
const draw=(t,w,h)=>{studio.render(clip,t,w,h);return view}

function preview(){
  if(exporting||!studio)return
  const rect=view.getBoundingClientRect()
  const w=16*clamp(Math.ceil(rect.width*devicePixelRatio/16),160)
  // Keep the preview grid in world space on the constant-speed rail.
  // It lives behind the canvas and never enters an exported frame.
  if(clip.rail)grid.style.setProperty('--travel',(-seconds*clip.rail[0]*rect.height/clip.tripod[0])+'px')
  if(w)draw(progress(clip,seconds),w,w/16*9)
  $('elapsed').textContent=timecode(seconds)
  timeline.style.setProperty('--cursor',(seconds/duration()*100)+'%')
  timeline.setAttribute('aria-valuenow',seconds.toFixed(3))
  timeline.setAttribute('aria-valuetext',seconds.toFixed(2)+' 秒')
}
function tick(now) {
  if(!playing)return
  seconds+=Math.max(0,now-lastTime)*.001*speed
  lastTime=now
  if(seconds>=duration()) {
    if(loop)seconds%=duration()
    else{seconds=duration();pause()}
  }
  preview()
  if(playing)frameRequest=requestAnimationFrame(tick)
}
function pause() {
  if(!playing)return
  playing=false
  cancelAnimationFrame(frameRequest)
  $('play').replaceChildren(icon(Play,'play'))
  $('play').setAttribute('aria-label','播放')
}
function toggle() {
  if(playing){pause();return}
  if(poster||seconds>=duration())seconds=0
  playing=true
  poster=false
  $('play').replaceChildren(icon(Pause,'pause'))
  $('play').setAttribute('aria-label','暂停')
  lastTime=performance.now()
  frameRequest=requestAnimationFrame(tick)
}
function seek(t){
  pause()
  poster=false
  seconds=clamp(t,duration())
  preview()
}
function step(n){
  const fps=Number($('rate').value)
  seek((Math.round(seconds*fps)+n)/fps)
}
function ruler() {
  const [a,b,c]=clip.times
  $('track').classList.toggle('raw',!!clip.tripod)
  $('phase').textContent=clip.tripod?'原速动作 · '+rawCamera():'慢镜特写'
  $('track').style.gridTemplateColumns=clip.tripod?'1fr':[a,b-a,c-b].map(t=>t+'fr').join(' ')
  const ruler=$('ruler')
  ruler.replaceChildren()
  const interval=innerWidth<701?20:10
  const end=Math.round(c*10)
  for(let i=0;i<=end;i++) {
    const major=i%interval===0||i===end
    const tick=document.createElement('i')
    tick.style.left=i/end*100+'%'
    if(major)tick.className='major'
    ruler.append(tick)
    if(major&&(i===end||end-i>=interval*.6)){
      const text=document.createElement('span')
      text.style.left=tick.style.left
      text.textContent=(i/10).toFixed(1)+'s'
      ruler.append(text)
    }
  }
  timeline.setAttribute('aria-valuemax',c)
}
function selectClip(index,autoplay=true){
  pause()
  clip=clips[index]
  all('.card').forEach((el,i)=>pressed(el,index===i))
  $('sceneName').textContent=clip.name
  // Both traversals pass through the bottom corners on the way in or out.
  const across=['leap','cartwheel'].includes(clip.id)
  const top=clip.side==='both'||(across&&clip.tripod)
  $('screen').dataset.hud=top?'top':across?'top-'+clip.side:clip.side
  grid.style.removeProperty('--travel')
  $('duration').textContent=timecode(duration())
  ruler()
  seconds=clip.poster
  $('space').textContent=({left:'左侧留白',right:'右侧留白',both:'两侧留白',raw:rawCamera()})[clip.side]
  poster=true
  if(autoplay&&!matchMedia('(prefers-reduced-motion: reduce)').matches)toggle()
  preview()
}
function makeCards(){
  $('lastShortcut').textContent=String(clips.length)
  for(const [i,item] of clips.entries()){
    const b=document.createElement('button')
    b.className='card'
    b.title=item.name+'（'+(i+1)+'）'
    b.setAttribute('aria-keyshortcuts',String(i+1))
    b.style.setProperty('--color',item.color)
    b.innerHTML='<span class="thumb"><img alt=""><span class="check"></span></span>'+
      '<span class="cardInfo">'+item.name+'<small>'+item.times[2].toFixed(1)+'s</small></span>'
    b.querySelector('.check').append(icon(Check,'check'))
    b.addEventListener('click',()=>selectClip(i))
    $('cards').append(b)
  }
}
const defaultSkin=ember()
let skin=defaultSkin,slim=false
function updateSkin() {
  // The built-in model has a tailored slim variant. A user's atlas is
  // always read using its actual Java UV layout, with no resizing of faces.
  let atlas=skin
  if(skin===defaultSkin&&slim) {
    atlas=canvas(64)
    const ctx=atlas.getContext('2d')
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(skin,0,0)
    for(const [x,y] of [[40,16],[40,32],[32,48],[48,48]]) {
      ctx.clearRect(x,y,16,16)
      for(const [u,dx,w] of [[0,0,4],[4,4,3],[8,7,4],[12,11,3]])ctx.drawImage(skin,x+u,y+4,4,12,x+dx,y+4,w,12)
      ctx.drawImage(skin,x+4,y,8,4,x+4,y,6,4)
    }
  }
  studio.setSkin(normalizeSkin(atlas),slim)
  all('[data-arm]').forEach(b=>pressed(b,(b.dataset.arm==='slim')===slim))
  $('restore').hidden=skin===defaultSkin
  $('dimensions').textContent=skin.width+' × '+skin.height+' px'
  studio.portrait(144)
  $('avatar').src=view.toDataURL()
  all('.thumb img').forEach((img,i)=>{
    const c=finished[i]
    studio.render(c,c.poster,480,270,'thumb')
    img.src=view.toDataURL()
  })
  preview()
}
async function importFile(file) {
  if(!file||modal()||importing)return
  importing=true
  pause()
  const url=URL.createObjectURL(file)
  try{
    const bytes=new Uint8Array(await file.slice(0,24).arrayBuffer())
    if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)) throw Error('请选择 PNG 格式的皮肤文件。')
    if(bytes.length<24||new DataView(bytes.buffer).getUint32(16)>1024||new DataView(bytes.buffer).getUint32(20)>1024)
      throw Error('皮肤尺寸过大，请使用宽度不超过 1024 的 Java 皮肤。')
    const image=await loadImage(url)
    normalizeSkin(image)
    skin=image
    $('filename').textContent=file.name
    $('filename').title=file.name
    updateSkin()
  }catch(error){
    notice(error.name==='EncodingError'?'PNG 无法解码，请检查文件。':error.message)
  }finally{
    URL.revokeObjectURL(url)
    importing=false
  }
}

function setMode(next){
  if(clips===next)return
  const index=clips.indexOf(clip)
  const time=sourceTime(clip,seconds)
  const resume=playing,still=poster
  clips=next
  pressed($('rawMode'),clips===rehearsals)
  pressed($('filmMode'),clips===finished)
  all('.cardInfo small').forEach((el,i)=>el.textContent=clips[i].times[2].toFixed(1)+'s')
  selectClip(index,false)
  seconds=editTime(clip,time)
  poster=still
  preview()
  if(resume)toggle()
}
function connectedControls(){
  $('rawMode').onclick=()=>setMode(rehearsals)
  $('filmMode').onclick=()=>setMode(finished)
  $('play').onclick=toggle
  $('prev').onclick=()=>step(-1)
  $('next').onclick=()=>step(1)
  $('loop').onclick=()=>pressed($('loop'),loop=!loop)
  $('speed').onchange=e=>{
    speed=Number(e.target.value)
    document.querySelector('.speed span').textContent=speed+'×'
    e.target.blur()
  }
  const scrub=e=>{
    const rect=timeline.getBoundingClientRect()
    seek((e.clientX-rect.left)*duration()/rect.width)
  }
  timeline.onpointerdown=e=>{
    if(e.button!==0)return
    timeline.setPointerCapture(e.pointerId)
    scrub(e)
  }
  timeline.onpointermove=e=>{if(timeline.hasPointerCapture(e.pointerId))scrub(e)}
  timeline.onpointerup=e=>{if(timeline.hasPointerCapture(e.pointerId))scrub(e)}
  $('screen').onclick=e=>{if(!e.target.closest('.hud'))toggle()}
  const backs=all('button[data-bg]')
  for(const b of backs)b.onclick=()=>{
    $('screen').dataset.bg=b.dataset.bg
    backs.forEach(el=>pressed(el,el===b))
  }
  const syncFull=()=>{
    const active=document.fullscreenElement||editor.classList.contains('expanded')
    $('full').replaceChildren(active?icon(Minimize,'minimize'):icon(Maximize,'maximize'))
    $('full').setAttribute('aria-label',active?'退出全屏':'全屏预览')
  }
  document.onfullscreenchange=syncFull
  $('full').onclick=async()=>{
    if(document.fullscreenElement)return document.exitFullscreen()
    if(!editor.classList.contains('expanded')&&editor.requestFullscreen){
      try {await editor.requestFullscreen();return}catch{}
    }
    editor.classList.toggle('expanded')
    syncFull()
  }
  $('import').onclick=()=>$('upload').click()
  $('upload').onchange=e=>{
    importFile(e.target.files[0])
    e.target.value=''
  }
  $('restore').onclick=()=>{
    pause()
    skin=defaultSkin
    $('filename').textContent=$('filename').title='Ember.png'
    updateSkin()
  }
  all('[data-arm]').forEach(b=>b.onclick=()=>{
    slim=b.dataset.arm==='slim'
    updateSkin()
  })
  document.ondragover=e=>{
    e.preventDefault()
    if(!modal()&&e.dataTransfer.types.includes('Files'))editor.classList.add('drag')
  }
  document.ondragleave=e=>{if(!e.relatedTarget)editor.classList.remove('drag')}
  document.ondrop=e=>{
    e.preventDefault()
    editor.classList.remove('drag')
    importFile(e.dataTransfer.files[0])
  }
  $('shortcuts').onclick=()=>{pause();$('help').showModal()}
  document.addEventListener('keydown',e=>{
    if(modal()||e.metaKey||e.ctrlKey||e.altKey||e.target.tagName==='SELECT')return
    const k=e.key.toLowerCase()
    if(k==='escape'&&editor.classList.contains('expanded'))$('full').click()
    else if(k===' ')toggle()
    else if(k==='arrowleft')step(-1)
    else if(k==='arrowright')step(1)
    else if(k==='home')seek(0)
    else if(k==='end')seek(duration())
    else if(k==='f')$('full').click()
    else if(k==='l')$('loop').click()
    else if(k==='e')$('export').click()
    else if(/^[1-9]$/.test(k)&&Number(k)<=clips.length)selectClip(Number(k)-1)
    else return
    e.preventDefault()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  new ResizeObserver(()=>{ruler();preview()}).observe($('stage'))
}

function exportOptions() {
  const single=$('format').value==='single'
  const fps=Number($('rate').value)
  const height=Number($('resolution').value)
  $('rateLabel').hidden=single
  $('hint').textContent=single?'保存当前时间点的透明画面，不含预览背景或界面。':'包含透明通道。解压后按所选帧率将 PNG 序列导入剪辑软件。预览背景和倍速不影响导出。'
  $('count').textContent=single?timecode(seconds)+' · 单帧':duration().toFixed(1)+' 秒 · '+Math.round(duration()*fps)+' 帧 · '+fps+' fps'
  return {fps,height,single}
}
function exportControls(){
  $('settings').onchange=exportOptions
  $('export').onclick=()=>{
    if(importing)return notice('请等待皮肤加载完成。')
    pause()
    $('currentThumb').src=view.toDataURL()
    $('outName').textContent=clip.name+(clip.tripod?' · 原速动作':' · 运镜成片')
    $('outError').textContent=''
    exportOptions()
    output.showModal()
  }
  function close(dialog){
    if(exporting)exporting.abort()
    else dialog.close()
  }
  for(const dialog of all('dialog')){
    dialog.querySelector('.close').onclick=()=>close(dialog)
    dialog.oncancel=e=>{e.preventDefault();close(dialog)}
    dialog.onclick=e=>{
      if(e.target===dialog&&!exporting&&!dialog.matches(':hover'))dialog.close()
    }
  }
  $('cancel').onclick=()=>close(output)
  const report=(done,total)=>{
    $('progress').querySelector('progress').value=done/total
    $('progress').querySelector('span').textContent='正在渲染 '+done+' / '+total+' 帧'
  }
  $('start').onclick=async()=>{
    if(exporting)return
    const options=exportOptions()
    exporting=new AbortController()
    $('progress').hidden=false
    $('outError').textContent=''
    $('settings').disabled=$('start').disabled=true
    report(0,options.single?1:Math.round(options.fps*duration()))
    try{
      await download({...options,signal:exporting.signal,clip,seconds,report,draw})
      output.close()
      notice(options.single?'已生成透明 PNG':'已生成透明 PNG 序列，正在下载 ZIP')
    }catch(e){
      if(e.name==='AbortError'){output.close();notice('已取消导出')}
      else $('outError').textContent=e.message
    }finally{
      exporting=null
      $('settings').disabled=$('start').disabled=false
      $('progress').hidden=true
      preview()
    }
  }
}
async function init(){
  studio=await stage(view)
  makeCards()
  updateSkin()
  selectClip(0,false)
  connectedControls()
  exportControls()
  $('loading').hidden=true
}
init().catch(error=>{
  console.error(error)
  $('loading').textContent='3D 预览加载失败。请使用启用了 WebGL 2 和硬件加速的现代浏览器打开。'
})
