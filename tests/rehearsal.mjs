import {build} from 'esbuild'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {openBrowser} from './browser.mjs'
import {rehearsals as clips} from '../src/motion.js'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const release=process.argv.includes('--release')
const pair=process.argv.includes('--pair')
const fps=release?60:30
const output=release?'samples/VoxelCut-V5-'+(pair?'Duo-':'')+'Rehearsal.mp4':'checks/v5/draft.mp4'
await mkdir(release?'samples':'checks/v5',{recursive:true})
const {browser,page}=await openBrowser()
const code=(await build({stdin:{resolveDir:process.cwd(),contents:`
import {stage} from './src/stage.js'
import {rehearsals as clips} from './src/motion.js'
import {canvas,ember,normalizeSkin} from './src/skin.js'
window.init=async()=>{
 const w=${pair||release?1280:640},h=w*9/16
 const can=canvas(w,h),s=await stage(can)
 s.setSkin(normalizeSkin(ember()),false)
 const ctx=canvas(w,h).getContext('2d')
 window.frame=(i,t)=>{
   s.render(clips[i],t,w,h)
   ctx.fillStyle='#555c67'
   ctx.fillRect(0,0,w,h)
   ctx.fillStyle='#626a74'
   const [span,y]=clips[i].tripod
   const spacing=w/16
   const shift=clips[i].rail?t*clips[i].rail[0]*h/span:0
   for(let x=-Math.round(shift%spacing);x<w;x+=spacing)ctx.fillRect(x,0,1,h)
   const floor=h/2+h*y/span
   ctx.fillRect(0,floor,w,1)
   ctx.drawImage(can,0,0)
   return ctx.canvas.toDataURL('image/jpeg',.94).split(',')[1]
 }
}`},bundle:true,loader:{'.png':'dataurl'},write:false})).outputFiles[0].text
const proc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate',String(fps),'-i','pipe:0','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','17','-movflags','+faststart',output],{stdio:['pipe','ignore','inherit']})
const exit=once(proc,'close')
try {
 await page.addScriptTag({content:code})
 await page.evaluate(()=>window.init())
 for(const [i,c] of clips.entries()){
   if(pair&&!['leap','cartwheel'].includes(c.id))continue
   for(let j=0;j<Math.round(c.duration*fps);j++){
     const data=await page.evaluate(([i,j])=>window.frame(i,j),[i,j/fps])
     if(!proc.stdin.write(Buffer.from(data,'base64')))await once(proc.stdin,'drain')
   }
   console.log(c.id)
 }
 proc.stdin.end()
 assert.equal((await exit)[0],0)
 console.log(output)
} finally {await browser.close();if(proc.exitCode===null)proc.kill()}
