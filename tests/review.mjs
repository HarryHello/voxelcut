import {build} from 'esbuild'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {openBrowser} from './browser.mjs'
import {clips} from '../src/motion.js'
import {mkdir} from 'node:fs/promises'
await mkdir('checks/v5',{recursive:true})
const {browser,page}=await openBrowser()
const code=(await build({stdin:{resolveDir:process.cwd(),contents:`
import {stage} from './src/stage.js'
import {clips} from './src/motion.js'
import {canvas,ember,normalizeSkin} from './src/skin.js'
window.init=async()=>{
 const can=canvas(640,360),s=await stage(can)
 s.setSkin(normalizeSkin(ember()),false)
 const ctx=canvas(640,360).getContext('2d')
 window.frame=(i,t)=>{
   s.render(clips[i],t,640,360)
   ctx.fillStyle='#555c67'
   ctx.fillRect(0,0,640,360)
   ctx.drawImage(can,0,0)
   return ctx.canvas.toDataURL('image/jpeg',.94).split(',')[1]
 }
}`},bundle:true,loader:{'.png':'dataurl'},write:false})).outputFiles[0].text
const proc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate','20','-i','pipe:0','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','17','-movflags','+faststart','checks/v5/finished.mp4'],{stdio:['pipe','ignore','inherit']})
const exit=once(proc,'close')
try {
 await page.addScriptTag({content:code})
 await page.evaluate(()=>window.init())
 for(const [i,c] of clips.entries()){
   for(let j=0;j<c.times[2]*20;j++){
     const data=await page.evaluate(([i,j])=>window.frame(i,j/20),[i,j])
     if(!proc.stdin.write(Buffer.from(data,'base64')))await once(proc.stdin,'drain')
   }
   console.log(c.name)
 }
 proc.stdin.end()
 console.log(await exit)
} finally {await browser.close();if(proc.exitCode===null)proc.kill()}
