import {useRef,useState} from 'react'
import {ArrowRight,Clock3} from 'lucide-react'
import {api,useAction,useResource} from './api'
import {SignInGate,useSession} from './session'
import {label,labels} from './types'
import {ActionLink,Button,CodeBlock,Empty,Field,Link,Loading,Options,PageTitle,Problem,Segments,navigate} from './ui'

type Ref={slug:string;version:number}
type Card=Ref&{title:string;topic:string;concept?:string;minutes:number;summary:string}
type Lesson=Card&{prerequisites:string[];sections:{title:string;text:string}[];mistakes:string[];review?:Ref;sources:string[]}
type Detail={lesson:Lesson;check:Card;example?:{title:string;prompt:string;code:string;walkthrough:string;deeper:string};
  exercise?:Card&{kind:string};questions?:Card[];prerequisites?:Card[]}
const modes:[string,string][]=[['new','Học mới'],['recall','Ôn nhanh'],['deep','Đào sâu'],['check','Tự kiểm tra']]
const fold=(s:string)=>s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d')

export function Lessons({slug,params}:{slug?:string;params:URLSearchParams}){
  return slug?<LessonRoute key={slug+':'+params.toString()} slug={slug} params={params}/>:<LessonList params={params}/>
}
function LessonList({params}:{params:URLSearchParams}){
  const list=useResource<Card[]>('/lessons'),query=params.get('search')??'',topic=params.get('topic')??'',concept=params.get('concept')??''
  const words=fold(query).trim().split(/\s+/).filter(Boolean)
  const matches=list.data?.filter(l=>(!topic||l.topic===topic)&&(!concept||l.concept===concept)&&words.every(w=>fold(l.title+' '+l.summary).includes(w)))
  function filter(key:string,value:string){const next=new URLSearchParams(params);if(value)next.set(key,value);else next.delete(key);navigate('/bai-hoc'+(next.size?'?'+next:''),{preserveScroll:true})}
  return <div className="page narrow">
    <PageTitle title="Bài học tương tác" description="Hiểu cơ chế, tự giải thích và vận dụng vào code trước khi thử phỏng vấn." back={['/lo-trinh','Lộ trình học']}/>
    <form className="panel content-panel form-grid" onSubmit={e=>{e.preventDefault();filter('search',String(new FormData(e.currentTarget).get('search')??'').trim())}}>
      <Field label="Tìm bài học"><input name="search" type="search" maxLength={120} key={query} defaultValue={query} placeholder="Khái niệm hoặc kỹ năng…"/></Field>
      <Field label="Chủ đề bài học"><select aria-label="Chủ đề bài học" value={topic} onChange={e=>filter('topic',e.target.value)}><option value="">Tất cả chủ đề</option><Options values={labels.topics}/></select></Field>
      <div className="action-row"><Button type="submit">Tìm bài học</Button>{params.size>0&&<Button tone="quiet" onClick={()=>navigate('/bai-hoc')}>Xóa bộ lọc</Button>}</div>
    </form>
    {list.loading&&<Loading/>}<Problem text={list.error} retry={list.reload}/>
    {matches&&<><p role="status" className="muted">{matches.length} / {list.data!.length} bài học · Đọc và tự đối chiếu chưa tạo bằng chứng thành thạo.</p>
      {matches.length?<div className="panel lesson-list">{matches.map(l=><article className="lesson-row" key={l.slug}>
        <div><span className="small muted">{label('topics',l.topic)} · {l.minutes} phút dự kiến</span><h2><Link href={'/bai-hoc/'+l.slug}>{l.title}</Link></h2><p>{l.summary}</p></div>
        <Link className="text-link" href={'/bai-hoc/'+l.slug} aria-label={'Học '+l.title}>Mở bài <ArrowRight size={16}/></Link>
      </article>)}</div>:<Empty title="Chưa có bài học phù hợp" detail="Thử từ khóa khác hoặc bỏ bộ lọc." action={<Button onClick={()=>navigate('/bai-hoc')}>Xóa bộ lọc</Button>}/>}</>}
  </div>
}
function LessonRoute({slug,params}:{slug:string;params:URLSearchParams}){
  const {user}=useSession(),action=useAction(),requestId=useRef(crypto.randomUUID())
  const mode=modes.some(([id])=>id===params.get('mode'))?params.get('mode')!:'new'
  const version=params.get('version'),root='/bai-hoc/'+encodeURIComponent(slug)
  const resource=useResource<Detail>('/lessons/'+encodeURIComponent(slug)+'?mode='+(mode==='check'?'check':'learn')+(version?'&version='+encodeURIComponent(version):''))
  const [answer,setAnswer]=useState(''),[revealed,setRevealed]=useState(false)
  if(resource.loading)return <Loading/>
  if(!resource.data)return <Problem text={resource.error} retry={resource.reload}/>
  const {lesson:l,example,exercise,questions,prerequisites,check}=resource.data
  const href=(next:string)=>root+'?version='+l.version+'&mode='+next
  const scope=l.concept?'concept='+encodeURIComponent(l.concept):'topic='+encodeURIComponent(l.topic)
  return <div className="page narrow lesson-page">
    <PageTitle title={l.title} description={l.summary} back={['/bai-hoc','Tất cả bài học']}/>
    <div className="metadata"><span>{label('topics',l.topic)}</span><span><Clock3 size={15} aria-hidden="true"/> {l.minutes} phút dự kiến</span><span>v{l.version}</span></div>
    <Segments title="Cách học" values={modes} selected={mode} change={next=>navigate(href(next),{preserveScroll:true})}/>
    {mode==='check'?<section className="panel content-panel stack" aria-labelledby="lesson-check">
      <h2 id="lesson-check">Kiểm tra không nhìn đáp án</h2><p>Tự trả lời câu “{check.title}”. Câu này khác ví dụ minh họa trong bài học.</p>
      <p className="muted">Kết quả và lịch ôn chỉ cập nhật khi bạn nộp bài. Gợi ý hoặc đáp án đã xem sẽ được ghi nhận trong lượt luyện.</p>
      {user?<Button tone="primary" disabled={action.busy} onClick={()=>void action.run(async()=>{
        const session=await api<{id:string}>('/lessons/'+encodeURIComponent(slug)+'/'+l.version+'/check',{method:'POST',body:{id:requestId.current}})
        navigate('/phien-hoc/'+session.id)
      })}>{action.busy?'Đang tạo lượt kiểm tra…':'Bắt đầu kiểm tra'} <ArrowRight size={16}/></Button>:<SignInGate detail="Đăng nhập để lưu lượt kiểm tra và nhận lịch ôn riêng."/>}
      <Problem text={action.error}/>
    </section>:example&&<>
      {prerequisites&&prerequisites.length>0&&<nav className="lesson-prerequisites" aria-label="Kiến thức tiên quyết"><strong>Nên biết trước</strong>{prerequisites.map(p=><Link className="text-link" key={p.slug} href={'/bai-hoc/'+p.slug}>{p.title}</Link>)}</nav>}
      {mode==='recall'?<p className="notice">Tự giải thích cơ chế trước khi mở phần đối chiếu. Lượt đọc này không được chấm điểm.</p>:<section className="lesson-reading stack">{l.sections.map(s=><div key={s.title}><h2>{s.title}</h2><p>{s.text}</p></div>)}</section>}
      <section className="panel content-panel stack" aria-labelledby="lesson-example"><h2 id="lesson-example">Thử giải thích ví dụ</h2>
        <h3>{example.title}</h3><p>{example.prompt}</p><CodeBlock language={l.topic==='sql'?'T-SQL':'C#'}>{example.code}</CodeBlock>
        <Field label="Lập luận thử (chưa lưu)"><textarea rows={4} maxLength={4000} value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Điều gì xảy ra, vì sao, và cần kiểm tra thêm điều gì?"/></Field>
        <div><Button aria-expanded={revealed} aria-controls="lesson-walkthrough" onClick={()=>setRevealed(x=>!x)}>{revealed?'Ẩn đối chiếu':'Mở phần đối chiếu'}</Button></div>
        {revealed&&<div id="lesson-walkthrough" className="lesson-reading stack"><h3>Đối chiếu lập luận</h3><p>{example.walkthrough}</p>
          <p className="small muted">Đây là tự đối chiếu. Hãy làm câu kiểm tra riêng để ghi nhận bằng chứng.</p>
          {mode==='recall'&&l.sections.map(s=><div key={s.title}><h3>{s.title}</h3><p>{s.text}</p></div>)}</div>}
      </section>
      {mode==='deep'&&<section className="lesson-reading stack"><h2>Đào sâu cách kiểm chứng</h2><p>{example.deeper}</p></section>}
      <section className="lesson-reading stack"><h2>Lỗi cần tránh</h2><ul>{l.mistakes.map(m=><li key={m}>{m}</li>)}</ul></section>
      <section className="panel content-panel stack"><h2>Vận dụng và kiểm chứng</h2>
        <div className="action-row"><ActionLink tone="primary" href={href('check')}>Tự kiểm tra <ArrowRight size={16}/></ActionLink>
          {exercise&&<ActionLink href={'/'+exercise.kind+'/'+exercise.slug+'?version='+exercise.version}>{exercise.title}</ActionLink>}
          {l.review&&<ActionLink href={'/thuc-hanh?mode=review&case='+l.review.slug}>Luyện code review</ActionLink>}</div>
        <p className="small muted">Nộp câu trả lời và xem phản hồi để đưa kiến thức vào lịch ôn. Đọc bài hoặc mở đáp án không tăng mastery.</p>
        <Link className="text-link" href="/on-tap">Xem lịch ôn của tôi</Link>
      </section>
      <details className="details" open={mode==='deep'}><summary>Phỏng vấn, luyện nhớ và nguồn tham khảo</summary><div className="stack">
        {questions?.map(q=><Link className="text-link" key={q.slug} href={'/cau-hoi/'+q.slug}>{q.title}</Link>)}
        <div className="action-row"><ActionLink href={'/phien-hoc?mode=flashcard&'+scope}>Flashcard</ActionLink><ActionLink href={'/phien-hoc?mode=quiz&'+scope}>Luyện trắc nghiệm</ActionLink><ActionLink href={'/phong-van?topics='+l.topic}>Phỏng vấn chủ đề này</ActionLink></div>
        <h3>Đọc thêm từ nguồn</h3><ul className="lesson-sources">{l.sources.map(s=><li key={s}><a href={s} target="_blank" rel="noreferrer">{new URL(s).pathname.split('/').filter(Boolean).slice(-2).join(' / ')}</a></li>)}</ul>
      </div></details>
    </>}
  </div>
}
