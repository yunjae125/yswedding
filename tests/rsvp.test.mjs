import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
const origin='https://yunjae125.github.io';
const adminKey='test-admin-'+crypto.randomUUID();
function fixture(env={}){
 const sql=new DatabaseSync(':memory:');
 for(const file of ['0000_lonely_speedball.sql','0001_rsvp.sql'])sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8').replaceAll('--> statement-breakpoint',''));
 const DB={prepare(query){let values=[];return {bind(...args){values=args;return this},async first(){return sql.prepare(query).get(...values)||null},async all(){return {results:sql.prepare(query).all(...values)}},async run(){return sql.prepare(query).run(...values)}}}};
 const payload={id:crypto.randomUUID(),attend:'yes',side:'groom',name:'하객',phone:'010-1234-5678',companions:2,meal:'yes',note:'축하해요'};
 async function call(method='POST',body,headers={}){const h={Origin:origin,...headers};if(body!==undefined)h['Content-Type']='application/json';const res=await worker.fetch(new Request('https://test.example/api/rsvp',{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)}),{DB,RSVP_ADMIN_KEY:adminKey,...env});return {status:res.status,headers:res.headers,data:await res.json()}}
 const list=()=>call('GET',undefined,{Authorization:'Bearer '+adminKey});
 return {sql,payload,call,list};
}
test('참석 정보 저장 후 관리자만 조회',async()=>{const f=fixture();assert.equal((await f.call('POST',f.payload)).status,200);const r=await f.list();assert.equal(r.status,200);assert.equal(r.data.rsvps.length,1);assert.deepEqual({...r.data.rsvps[0],created:0,updated:0},{id:f.payload.id,attend:1,side:'groom',name:'하객',phone:'010-1234-5678',companions:2,meal:1,note:'축하해요',created:0,updated:0})});
test('관리자 비밀번호 없거나 틀리면 조회 차단',async()=>{const f=fixture();await f.call('POST',f.payload);assert.equal((await f.call('GET')).status,401);assert.equal((await f.call('GET',undefined,{Authorization:'Bearer wrong-key'})).status,401);const unset=fixture({RSVP_ADMIN_KEY:undefined});assert.equal((await unset.call('GET',undefined,{Authorization:'Bearer '+adminKey})).status,503)});
test('같은 기기에서 다시 보내면 한 줄만 고쳐짐',async()=>{const f=fixture();await f.call('POST',f.payload);const first=(await f.list()).data.rsvps[0];assert.equal((await f.call('POST',{...f.payload,attend:'no'})).status,200);const rows=(await f.list()).data.rsvps;assert.equal(rows.length,1);assert.equal(rows[0].attend,0);assert.equal(rows[0].companions,0);assert.equal(rows[0].meal,null);assert.equal(rows[0].created,first.created)});
test('선택 항목 없이도 저장',async()=>{const f=fixture();const {phone,note,meal,...required}=f.payload;assert.equal((await f.call('POST',{...required,companions:0})).status,200);const row=(await f.list()).data.rsvps[0];assert.equal(row.phone,null);assert.equal(row.note,null);assert.equal(row.meal,null)});
test('입력값 경계 검사',async()=>{const f=fixture();for(const patch of [{id:'bad'},{attend:'maybe'},{side:'both'},{name:''},{name:' '},{name:'가'.repeat(31)},{phone:'abc'},{phone:'1'.repeat(21)},{companions:11},{companions:-1},{companions:1.5},{companions:'2'},{meal:'maybe'},{note:'가'.repeat(101)}])assert.equal((await f.call('POST',{...f.payload,...patch})).status,400,JSON.stringify(patch));assert.equal((await f.call('POST',{...f.payload,name:'가'.repeat(30),note:'가'.repeat(100),companions:10})).status,200);assert.equal((await f.list()).data.rsvps.length,1)});
test('다른 출처·잘못된 형식 차단',async()=>{const f=fixture();assert.equal((await f.call('POST',f.payload,{Origin:'https://evil.example'})).status,403);assert.equal((await f.call('DELETE',f.payload)).status,405);assert.equal((await f.call('POST',null)).status,400);const pre=await worker.fetch(new Request('https://test.example/api/rsvp',{method:'OPTIONS',headers:{Origin:origin}}),{});assert.equal(pre.status,204);assert.match(pre.headers.get('Access-Control-Allow-Headers'),/Authorization/);assert.equal((await f.list()).data.rsvps.length,0)});
test('Cloudflare 진입점은 두 API만 공개',async()=>{const entry=(await import('../worker/guestbook-cloudflare.js')).default;const f=fixture();for(const [path,status] of [['/api/rsvp',401],['/api/messages',200],['/',404],['/index.html',404]]){const res=await entry.fetch(new Request('https://w.example'+path,{headers:{Origin:origin}}),{DB:{prepare(){return {bind(){return this},async all(){return {results:[]}}}}},RSVP_ADMIN_KEY:adminKey});assert.equal(res.status,status,path)}});
