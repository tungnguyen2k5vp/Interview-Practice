import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile,readdir} from 'node:fs/promises'
import {resolve} from 'node:path'

export async function checkLessons({page,client,peer,send,browser,baseURL,screenshots}){
 const dir=resolve(import.meta.dirname,'../../server/Content'),seeds=JSON.parse(await readFile(resolve(dir,'lessons.json'),'utf8'))
 const qs=(await Promise.all((await readdir(dir)).filter(f=>/^questions.*\.json$/.test(f)).map(async f=>JSON.parse(await readFile(resolve(dir,f),'utf8'))))).flat()
 const before=await send(client,'/concepts/di/evidence'),activity=(await send(client,'/dashboard')).month
 const lessons=await send(client,'/lessons');assert.equal(lessons.length,30)
 for(const seed of seeds){
  const detail=await send(client,'/lessons/'+seed.slug+'?version=1')
  assert(detail.example.code&&detail.example.walkthrough,seed.slug)
  assert.equal(detail.check.slug,seed.check.slug);assert.equal(detail.check.version,seed.check.version)
  assert(!Object.hasOwn(detail.check,'choices')&&!Object.hasOwn(detail.check,'correctIndex'))
  const blind=await send(client,'/lessons/'+seed.slug+'?mode=check')
  assert.deepEqual(Object.keys(blind).sort(),['check','lesson'])
  assert(!Object.hasOwn(blind.lesson,'sections')&&!Object.hasOwn(blind.lesson,'example'))
 }
 await page.goto('/bai-hoc?concept=di');await page.getByText('1 / 30 bài học',{exact:false}).waitFor()
 await page.getByRole('link',{name:'DI: dependency sống trong bao lâu?',exact:true}).click()
 await page.getByRole('heading',{name:'Hiểu cơ chế',exact:true}).waitFor()
 await page.getByLabel('Lập luận thử (chưa lưu)',{exact:true}).fill('Mỗi công việc cần một scope riêng và được dispose khi xong.')
 await page.getByRole('button',{name:'Mở phần đối chiếu',exact:true}).click()
 await page.getByRole('heading',{name:'Đối chiếu lập luận',exact:true}).waitFor()
 assert.deepEqual(await send(client,'/concepts/di/evidence'),before,'Reading and self reflection do not change mastery')
 assert.deepEqual((await send(client,'/dashboard')).month,activity,'Reading does not fabricate activity evidence')
 await page.getByRole('button',{name:'Ôn nhanh',exact:true}).click()
 assert.equal(await page.getByRole('heading',{name:'Hiểu cơ chế',exact:true}).count(),0)
 await page.getByRole('button',{name:'Mở phần đối chiếu',exact:true}).click()
 await page.getByRole('heading',{name:'Hiểu cơ chế',exact:true}).waitFor()
 await page.getByRole('button',{name:'Đào sâu',exact:true}).click()
 await page.getByRole('heading',{name:'Đọc thêm từ nguồn',exact:true}).waitFor()
 await page.getByRole('link',{name:'Phỏng vấn chủ đề này',exact:true}).click()
 assert(await page.getByRole('checkbox',{name:'ASP.NET Core',exact:true}).isChecked())
 await page.goto('/bai-hoc/numeric-precision?mode=deep');await page.getByRole('link',{name:'Flashcard',exact:true}).click()
 assert.equal(await page.getByLabel('Chủ đề',{exact:true}).inputValue(),'csharp')
 const path='/lessons/numeric-precision/1/check',id=randomUUID()
 await send(client,path,'POST',{id:'00000000-0000-0000-0000-000000000000'},[400])
 const guest=await browser.newContext({baseURL})
 try{await send(guest.request,'/lessons');await send(guest.request,path,'POST',{id:randomUUID()},[401])}finally{await guest.close()}
 const [a,b]=await Promise.all([0,1].map(()=>send(client,path,'POST',{id})))
 assert.equal(a.id,b.id);assert.equal(a.items.length,1);assert.equal(a.items[0].slug,'integer-widen-after')
 await send(peer.request,path,'POST',{id},[409]);await send(peer.request,'/study-sessions/'+id,'GET',undefined,[404])
 await page.goto('/bai-hoc/numeric-precision?mode=check')
 assert.equal(await page.getByRole('heading',{name:'Hiểu cơ chế',exact:true}).count(),0)
 assert.equal(await page.locator('pre').count(),0)
 await page.getByRole('button',{name:'Bắt đầu kiểm tra',exact:true}).click()
 await page.waitForURL('**/phien-hoc/*')
 const studyId=new URL(page.url()).pathname.split('/').at(-1),quiz=qs.find(q=>q.slug==='integer-widen-after').content.quiz
 await page.getByRole('radio',{name:quiz.vi[(quiz.correctIndex+1)%quiz.vi.length],exact:true}).check()
 await page.getByRole('button',{name:'Nộp câu trả lời'}).click();await page.waitForURL('**/luot-luyen/*')
 const attempt=await send(client,'/practice/attempts/'+new URL(page.url()).pathname.split('/').at(-1))
 assert.equal(attempt.studySessionId,studyId);assert.equal(attempt.correct,false)
 assert.equal(attempt.question.card.mastery,'review');assert(attempt.question.card.due)
 const saved=await send(client,'/study-sessions/'+studyId);assert.equal(saved.items[0].attempt.id,attempt.id)
 const admin=await browser.newContext({baseURL})
 try{
  await send(admin.request,'/auth/login','POST',{email:process.env.IP_ADMIN_EMAIL,password:process.env.IP_ADMIN_PASSWORD})
  const editPath='/admin/materials/lesson/numeric-precision',original=await send(admin.request,editPath)
  await send(client,editPath,'GET',undefined,[403]);await send(client,editPath,'PUT',{revision:original.latest,content:original.content},[403])
  for(const patch of [{prerequisites:['numeric-precision']},{prerequisites:[null]},{check:original.content.example},{check:{slug:'absent-qa',version:1}},{unexpected:'reject'}])
   await send(admin.request,editPath,'PUT',{revision:original.latest,content:{...original.content,...patch}},[400])
  const questionPath='/admin/questions/string-replace-result',head=await send(admin.request,questionPath)
  const unpublished=await send(admin.request,questionPath,'PUT',{revision:head.revision,content:head.content})
  let newer=await send(admin.request,questionPath,'PUT',{revision:unpublished.revision,content:head.content})
  for(const status of ['needs-review','verified','published'])newer=await send(admin.request,questionPath+'/publication','POST',{revision:newer.revision,status})
  await send(admin.request,editPath,'PUT',{revision:original.latest,content:{...original.content,example:{slug:'string-replace-result',version:unpublished.latest}}},[400])
  assert.equal((await send(client,'/lessons/text-units')).lesson.version,1,'Reviewed older pins remain readable')
  const draft=await send(admin.request,editPath,'PUT',{revision:original.latest,content:original.content})
  assert.equal(draft.version,original.latest+1)
  await send(client,'/lessons/numeric-precision?version='+draft.version,'GET',undefined,[404])
  await send(admin.request,editPath+'/'+draft.version+'/publish','POST')
  assert.equal((await send(client,'/lessons/numeric-precision')).lesson.version,draft.version)
  assert.equal((await send(client,'/lessons/numeric-precision?version=1')).lesson.version,1)
  assert.equal((await send(client,'/study-sessions/'+studyId)).items[0].version,1)
 }finally{await admin.close()}
 for(const width of [360,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:width<700?844:960})
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;localStorage.setItem('ip-theme',theme)},theme)
   for(const [name,path] of [['index','/bai-hoc'],['learn','/bai-hoc/dependency-lifetimes'],['deep','/bai-hoc/sql-three-valued?mode=deep'],['check','/bai-hoc/dependency-lifetimes?mode=check']]){
    await page.goto(path);await page.getByRole('heading',{level:1}).waitFor();await page.locator('.loading').first().waitFor({state:'detached'});await page.evaluate(()=>document.fonts.ready)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow '+width)
    await page.screenshot({path:resolve(screenshots,'lesson-'+name+'-'+width+'-'+theme+'.png'),animations:'disabled'})
   }
  }
 }
 await page.goto('/bai-hoc/dependency-lifetimes');await page.getByRole('heading',{level:1}).waitFor();await page.keyboard.press('Tab')
 assert.equal(await page.evaluate(()=>document.activeElement.className),'skip-link')
}
