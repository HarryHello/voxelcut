import {build} from 'esbuild'
import {openBrowser} from './browser.mjs'
const {browser,page}=await openBrowser()
const code=(await build({stdin:{resolveDir:process.cwd(),contents:`
import {stage} from './src/stage.js'
import {clips,rehearsals} from './src/motion.js'
import {canvas,ember,normalizeSkin} from './src/skin.js'
window.framing=async fps=>{
 const can=canvas(480,270),s=await stage(can)
 const ctx=canvas(480,270).getContext('2d',{willReadFrequently:true})
 let failures=0
 for(const slim of [false,true]){
  s.setSkin(normalizeSkin(ember()),slim)
  // Check the last *encoded* frame, which comes before the timeline end.
  for(const c of [...clips,...rehearsals]){
   const duration=c.times[2]
   const times=[0,duration,...[24,30,60].map(hz=>(Math.round(hz*duration)-1)/hz)]
   for(const t of times){
    s.render(c,t,480,270)
    ctx.clearRect(0,0,480,270)
    ctx.drawImage(can,0,0)
    const pixels=ctx.getImageData(0,0,480,270).data
    for(let j=3;j<pixels.length;j+=4){
      if(!pixels[j])continue
      console.log('Nonempty end frame: '+[c.id,c.tripod?'raw':'film',slim,t])
      failures++
      break
    }
   }
  }
  for(const c of clips) {
   let xmin=1,xmax=0,ymin=1,empty=0,failed=0,widest=0
   const [a,b]=c.times
   for(let i=0;i<=Math.round((b-a)*fps);i++){
    const t=a+i/fps
    s.render(c,t,480,270)
    ctx.clearRect(0,0,480,270)
    ctx.drawImage(can,0,0)
    const rgba=ctx.getImageData(0,0,480,270).data
    let left=480,right=0,top=270
    for(let k=3;k<rgba.length;k+=4){
      if(!rgba[k])continue
      const x=(k>>2)%480,y=Math.floor(k/1920)
      if(x<left)left=x
      if(x+1>right)right=x+1
      if(y<top)top=y
    }
    if(right<left)empty++
    // The near-still portrait crops the prop through the upper border.
    if(c.id==='bat'){
      let crossing=0
      for(let x=144;x<240;x++)if(rgba[4*x+3])crossing++
      if(crossing<12)failed++
    }
    widest=Math.max(widest,(right-left)/480)
    xmin=Math.min(xmin,left/480)
    xmax=Math.max(xmax,right/480)
    ymin=Math.min(ymin,top/270)
    if(c.side==='left'?left<240:c.side==='right'?right>240:left<160||right>320)failed++
   }
   console.log(c.id+(slim?' slim':' wide')+' '+JSON.stringify({xmin,xmax,ymin,widest,empty,failed}))
   failures+=failed+empty
  }
 }
 return failures
}`},bundle:true,loader:{'.png':'dataurl'},write:false})).outputFiles[0].text
try {
 await page.addScriptTag({content:code})
 if(await page.evaluate(fps=>window.framing(fps),Number(process.argv[2]||30)))process.exitCode=1
} finally {await browser.close()}
