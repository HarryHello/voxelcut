import { chromium } from 'playwright-core'
export async function openBrowser(){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  page.on('pageerror',e=>console.error('Page error',e))
  page.on('console',msg=>{if(msg.type()!=='warning')console.log(msg.text().slice(0,400))})
  return {browser,page}
}
