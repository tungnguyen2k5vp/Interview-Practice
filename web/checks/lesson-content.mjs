import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {resolve} from 'node:path'
const root=resolve(import.meta.dirname,'../..'),dir=resolve(root,'server/Content')
const read=file=>JSON.parse(readFileSync(resolve(dir,file),'utf8'))
const all=name=>readdirSync(dir).filter(f=>f===name+'.json'||f.startsWith(name+'-batch-')).flatMap(read)
const questions=new Map(all('questions').map(q=>[q.slug,q.content])),reviews=new Map(all('code-reviews').map(r=>[r.slug,r]))
const exercises=new Map(all('exercises').map(e=>[e.slug,e])),concepts=read('concepts.json'),lessons=read('lessons.json')
const manifest=JSON.parse(readFileSync(resolve(root,'docs/content/lessons-manifest.json'),'utf8'))
const canonical=v=>v&&typeof v==='object'?Array.isArray(v)?v.map(canonical):Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v
const digest=l=>createHash('sha256').update(JSON.stringify(canonical(l))).digest('hex')
const text=(s,max=4000)=>typeof s==='string'&&s.trim().length>0&&s.length<=max
const ref=(r,map)=>r&&r.version===1&&map.has(r.slug)
assert.equal(lessons.length,30)
assert.equal(new Set(lessons.map(l=>l.slug)).size,30)
assert.equal(new Set(lessons.map(l=>l.title)).size,30)
assert.equal(new Set(lessons.map(l=>l.check.slug)).size,30,'Each lesson has a distinct check')
assert.equal(manifest.items.length,lessons.length)
const bySlug=new Map(lessons.map(l=>[l.slug,l])),active=new Set(),visited=new Set()
function visit(slug){assert(bySlug.has(slug),'Missing prerequisite '+slug);assert(!active.has(slug),'Cycle '+slug);if(visited.has(slug))return;active.add(slug);for(const p of bySlug.get(slug).prerequisites)visit(p);active.delete(slug);visited.add(slug)}
for(const l of lessons){
 assert.deepEqual(Object.keys(l).sort(),['slug','version','title','topic','concept','minutes','prerequisites','summary','sections','exampleKind','example','check','mistakes','exercise','review','questions','sources'].sort(),l.slug)
 assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(l.slug)&&l.version===1&&text(l.title,160)&&text(l.summary,1000),l.slug)
 assert(l.concept===null||concepts.some(c=>c.id===l.concept),l.slug)
 assert(l.minutes>=5&&l.minutes<=45&&l.prerequisites.length<=8,l.slug);visit(l.slug)
 assert(l.sections.length>=2&&l.sections.every(s=>text(s.title,160)&&text(s.text)&&s.text.length>=160),l.slug)
 assert(l.mistakes.length>=2&&l.mistakes.every(s=>text(s,1000)),l.slug)
 assert(['question','review'].includes(l.exampleKind)&&ref(l.example,l.exampleKind==='question'?questions:reviews),l.slug)
 if(l.exampleKind==='question'){assert(questions.get(l.example.slug).code,l.slug);assert.notEqual(l.example.slug,l.check.slug,l.slug)}
 assert(ref(l.check,questions)&&[...questions.values()].some(q=>q.topic===l.topic),l.slug)
 assert(l.exercise||l.review,l.slug)
 if(l.exercise)assert(ref(l.exercise,exercises),l.slug)
 if(l.review)assert(ref(l.review,reviews),l.slug)
 assert(l.questions.length>0&&l.questions.every(r=>ref(r,questions)),l.slug)
 assert(l.sources.length>0&&l.sources.every(s=>{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='learn.microsoft.com'}),l.slug)
 const record=manifest.items.find(x=>x.slug===l.slug)
 assert.equal(record?.contentSha256,digest(l),'Update reviewed manifest for '+l.slug)
 assert.deepEqual(record.sources,l.sources,l.slug)
}
console.log('PASS 30 lesson schemas, distinct checks, versioned references, prerequisite DAG and reviewed content hashes')
