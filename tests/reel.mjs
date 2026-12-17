// Optional release smoke test. Export every preset from the built offline page
// and concatenate the PNGs into a ProRes 4444 reference file via local ffmpeg.
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {readFile,mkdir,stat} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {clips} from '../src/motion.js'
import {openBrowser} from './browser.mjs'
await mkdir('samples',{recursive:true})
const pair=process.argv.includes('--pair')
const fps=pair||process.argv.includes('--hd')?60:30
const height=pair||process.argv.includes('--hd')?1080:720
const output='samples/VoxelCut-V5-'+(pair?'Duo-':'')+'Alpha.mov'
if(await stat(output).catch(()=>null))throw Error('Already rendered: '+output)
const {browser,page}=await openBrowser()
const ffmpeg=spawn('ffmpeg',[
  '-nostdin','-v','error','-n','-f','image2pipe','-framerate',String(fps),'-c:v','png','-i','pipe:0',
  '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuva444p10le',
  '-c:v','prores_ks','-profile:v','4444','-alpha_bits','16','-vendor','apl0',
  '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
  output
],{stdio:['pipe','ignore','inherit']})
const exit=once(ffmpeg,'close')
try {
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.waitForSelector('#loading',{state:'hidden'})
  await page.click('#filmMode')
  let count=0
  for(const [i,clip] of clips.entries()) {
    if(pair&&!['leap','cartwheel'].includes(clip.id))continue
    await page.locator('.card').nth(i).click()
    await page.keyboard.press('Home')
    await page.click('#export')
    await page.selectOption('#resolution',String(height))
    await page.selectOption('#rate',String(fps))
    const got=page.waitForEvent('download',{timeout:150000})
    await page.click('#start')
    const item=await got
    const frames=unzipSync(await readFile(await item.path()))
    const total=Math.round(clip.times[2]*fps)
    assert.equal(Object.keys(frames).length,total)
    for(let j=0;j<total;j++){
      const bytes=frames[clip.id+'_'+String(j).padStart(4,'0')+'.png']
      assert.equal(bytes[25],6)
      const png=new DataView(bytes.buffer,bytes.byteOffset)
      assert.equal(png.getUint32(20),height)
      assert.equal(png.getUint32(16),height*16/9)
      if(!ffmpeg.stdin.write(bytes))await once(ffmpeg.stdin,'drain')
    }
    console.log(clip.name, count, count+total-1)
    count+=total
    await item.delete()
  }
  ffmpeg.stdin.end()
  assert.equal((await exit)[0],0)
  console.log('Rendered '+count+' frames')
} finally {
  await browser.close()
  if(ffmpeg.exitCode===null)ffmpeg.kill()
}
