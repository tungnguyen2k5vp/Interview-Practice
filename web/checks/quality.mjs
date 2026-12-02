import assert from 'node:assert/strict'
import {resolve} from 'node:path'

export async function quality({page,browser,baseURL,screenshots}){
  await page.goto('/thuc-hanh')
  await page.getByLabel('Phỏng vấn theo tình huống dự án').selectOption('booking-expiry')
  const answer=page.getByLabel('Lập luận cho tình huống'),text='Giữ bản lập luận khi thay nguồn mã.'
  await answer.fill(text)
  await page.getByLabel('URL repository GitHub').fill('https://github.com/tungnguyen2k5vp/Interview-Practice')
  assert.equal(await answer.inputValue(),text)
  await page.getByRole('button',{name:'Tệp ZIP',exact:true}).click()
  assert.equal(await answer.inputValue(),text)
  await page.getByRole('button',{name:'GitHub công khai',exact:true}).click()
  assert.equal(await answer.inputValue(),text)

  await page.goto('/coding')
  await page.getByText('80 / 80 bài tập',{exact:true}).waitFor()
  assert.equal(await page.locator('article.question-card').count(),9)
  await page.getByLabel('Tìm bài tập',{exact:true}).fill('ma xuat hien')
  await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click()
  await page.getByText('1 / 80 bài tập',{exact:true}).waitFor()
  await page.getByRole('link',{name:'Mở bài',exact:true}).click()
  await page.getByRole('heading',{name:'Mã xuất hiện đúng một lần',exact:true}).waitFor()
  await page.getByRole('link',{name:'Coding Practice',exact:true}).click()
  assert.equal(new URL(page.url()).searchParams.get('search'),'ma xuat hien')
  await page.getByRole('button',{name:'Xóa bộ lọc',exact:true}).click()
  await page.getByLabel('Kỹ năng',{exact:true}).selectOption('debug-lab')
  await page.getByText('30 / 80 bài tập',{exact:true}).waitFor()
  await page.goto('/coding?tag=debug-lab&page=2')
  await page.locator('article.question-card').first().waitFor()
  await page.getByLabel('Độ khó',{exact:true}).selectOption('easy')
  assert.equal(new URL(page.url()).searchParams.get('page'),null)
  await page.goto('/sql?search=no-match-20261202')
  await page.getByRole('heading',{name:'Không tìm thấy bài tập',exact:true}).waitFor()
  await page.getByRole('button',{name:'Xóa bộ lọc',exact:true}).first().click()
  await page.getByText('60 / 60 bài tập',{exact:true}).waitFor()

  const touch=await browser.newContext({baseURL,viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    const p=await touch.newPage();p.setDefaultTimeout(8000)
    await p.goto('/thiet-ke')
    await p.getByRole('button',{name:'Thêm vào sơ đồ',exact:true}).tap()
    const node=p.locator('svg .part').first(),cdp=await touch.newCDPSession(p)
    for(const fromRect of [false,true]){
      await node.scrollIntoViewIfNeeded()
      const box=await node.boundingBox(),x=fromRect?box.x+box.width-10:box.x+30,y=fromRect?box.y+box.height/2:box.y+18
      const before=(await node.getAttribute('transform')).match(/translate\((\d+) (\d+)\)/).slice(1).map(Number)
      const matrix=await p.locator('svg.design-board').evaluate(el=>({a:el.getScreenCTM().a,d:el.getScreenCTM().d}))
      const expected='translate('+Math.round(before[0]+60/matrix.a)+' '+Math.round(before[1]+24/matrix.d)+')'
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
      for(const step of [1,2,3]){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+20*step,y:y+8*step,id:1}]})
        await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      try{await p.waitForFunction(expected=>document.querySelector('svg .part')?.getAttribute('transform')===expected,expected,{timeout:5000})}
      catch(error){await p.screenshot({path:resolve(screenshots,'quality-touch-failure.png'),animations:'disabled'});throw new Error('Touch '+(fromRect?'rect':'text')+': expected '+expected+', got '+await node.getAttribute('transform'),{cause:error})}
    }
    await p.screenshot({path:resolve(screenshots,'quality-touch-390.png'),animations:'disabled'})
    const before=await node.getAttribute('transform');await node.focus();await p.keyboard.press('ArrowRight')
    const moved=await node.getAttribute('transform');assert.notEqual(moved,before)
    await p.reload();await node.waitFor();assert.equal(await node.getAttribute('transform'),moved)
    const scroll=p.locator('.design-scroll'),box=await scroll.boundingBox(),x=box.x+box.width-30,y=box.y+70
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:2}]})
    for(const step of [1,2,3]){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-25*step,y,id:2}]})
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert(await scroll.evaluate(el=>el.scrollLeft>0),'Blank canvas remains horizontally pannable')
  }finally{await touch.close()}

  await page.setViewportSize({width:390,height:844})
  await page.goto('/phong-van')
  const start=page.getByRole('button',{name:'Bắt đầu phỏng vấn',exact:true});await start.waitFor()
  assert((await start.boundingBox()).y<844)
  await page.screenshot({path:resolve(screenshots,'quality-mock-390.png'),animations:'disabled'})
  await page.goto('/ky-nang');await page.getByRole('heading',{name:'Cây kỹ năng',exact:true}).waitFor()
  await page.waitForFunction(()=>document.title.startsWith('Cây kỹ năng'))
  assert.equal(await page.locator('.mobile-title').innerText(),'Cây kỹ năng')
  await page.setViewportSize({width:1280,height:960})
  await page.goto('/cau-hoi');await page.locator('.question-card').first().waitFor()
  assert.equal(await page.locator('.question-card h3').count(),0)
  await page.evaluate(()=>document.documentElement.style.fontSize='200%')
  try{
    assert(await page.evaluate(()=>{
      const header=document.querySelector('.topbar').getBoundingClientRect(),button=document.querySelector('.quick-search').getBoundingClientRect()
      const brand=document.querySelector('.brand').getBoundingClientRect(),nav=document.querySelector('.nav-groups').getBoundingClientRect()
      return document.documentElement.scrollWidth<=innerWidth&&button.top>=header.top&&button.bottom<=header.bottom+1&&brand.bottom<=nav.top+1
    }),'Header and brand remain readable at 200% text size')
    await page.screenshot({path:resolve(screenshots,'quality-text200-1280.png'),animations:'disabled'})
  }finally{await page.evaluate(()=>document.documentElement.style.fontSize='')}
}
