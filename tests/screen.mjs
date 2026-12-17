import {openBrowser} from './browser.mjs'
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
await mkdir('checks',{recursive:true})
const {browser,page}=await openBrowser()
try{
await page.goto(pathToFileURL(resolve('index.html')).href)
await page.waitForSelector('.card img',{timeout:5000})
for(const [width,height] of [[1440,900],[390,844],[1280,720],[1024,768],[768,1024],[1920,1080]]){
 await page.setViewportSize({width,height})
 await page.waitForTimeout(320)
 await page.screenshot({path:'checks/ui'+width+'.png',fullPage:true})
}
}finally{await browser.close()}
