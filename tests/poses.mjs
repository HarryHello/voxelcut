import {build} from 'esbuild'
import {mkdir} from 'node:fs/promises'
import {openBrowser} from './browser.mjs'
await mkdir('checks/v5',{recursive:true})
const {browser,page}=await openBrowser()
const code=(await build({stdin:{resolveDir:process.cwd(),contents:`
import {stage} from './src/stage.js'
import {clips} from './src/motion.js'
import {canvas,ember,normalizeSkin} from './src/skin.js'
window.run=async(times)=>{
const can=canvas(400)
const s=await stage(can)
s.setSkin(normalizeSkin(ember()),false)
const w=352,h=198
const big=canvas(w*times.length,h*clips.length)
document.body.append(big)
const ctx=big.getContext('2d')
for(const [j,c] of clips.entries()) {
 for (const [i,t] of times.entries()) {
 s.render(c,t===-1?c.poster:t<=1?t*c.times[0]:t<=2?c.times[0]+(t-1)*(c.times[1]-c.times[0]):c.times[1]+(t-2)*(c.times[2]-c.times[1]),w*2,h*2)
 ctx.fillStyle='#292a32'
 ctx.fillRect(i*w,j*h,w-1,h-1)
 ctx.drawImage(can,i*w,j*h,w,h)
 }
}
}`},bundle:true,loader:{'.png':'dataurl'},write:false})).outputFiles[0].text
try{
await page.addScriptTag({content:code})
await page.evaluate(t=>window.run(t),process.argv.slice(2).length?process.argv.slice(2).map(Number):[.25,.7,1,-1,2.4])
await page.locator('canvas').screenshot({path:'checks/v5/poses.png',timeout:15000})
}finally{await browser.close()}
