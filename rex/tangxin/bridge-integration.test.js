/* Offline integration test. Only synthetic fixtures, no upstream requests. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const crypto = require('node:crypto'), zlib = require('node:zlib');
const script = fs.readFileSync(__dirname + '/tx-rex-bridge.js', 'utf8');
const endpoint = 'https://txscript.pages.dev/tx-rex/v1/';
const image = 'https://d22i72z1otaemb.cloudfront.net/media4/upload-image/2026-12-04/fixture.bnc';
const imgKey = 'synthetic-key-16';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aUuoAAAAASUVORK5CYII=', 'base64');
const prefs = Object.create(null), requests = [];
const coverStore = 'tx-rex-cover-key-v1';
// 1.0.2 persisted a valid key without a timestamp; it must not suppress refresh.
prefs[coverStore] = JSON.stringify({ v: 1, key: imgKey });
const video = { type:'video', id:'fixture', name:'Synthetic', img:image, duration:'02:05' };
function binary(bytes) { return { statusCode:200, bodyBytes:Uint8Array.from(bytes).buffer }; }
function upstream(o) {
  if (o.url === image) {
    assert.equal(o.method,'GET'); assert.equal(o.opts.redirection,false);
    assert.equal(o.headers.Cookie,undefined);
    const cipher = crypto.createCipheriv('aes-128-ecb',imgKey,null);
    requests.push({path:'/mock-image'});
    return binary(Buffer.concat([cipher.update(png),cipher.final()]));
  }
  assert.equal(o.method,'POST');
  const body=Buffer.from(o.bodyBytes);
  const key=crypto.createHmac('sha256','e0202eee7ef7807f').update(Buffer.from(o.headers.requestId.replace(/-/g,''),'hex')).digest();
  const decipher=crypto.createDecipheriv('aes-256-cbc',key,body.subarray(0,16));
  const envelope=JSON.parse(zlib.gunzipSync(Buffer.concat([decipher.update(body.subarray(16)),decipher.final()])));
  const path=o.url.split('/txapi')[1]; requests.push({path,data:envelope.data});
  const responses={ '/login/device':{token:'offline-fixture',user_id:'u'}, '/system/info':{img_key:imgKey,movie_nav:[{id:'1',name:'精选'}]}, '/movie/navBlock':[{items:[video,video,{id:'ad',name:'ad',type:'ad'}]}], '/search/up':{data:[{id:'author-fixture',nickname:'创作者甲'}],last_page:'2'}, '/search/movie':{data:[video],last_page:'4'}, '/movie/detail':{...video,play_links:[{name:'Test line',m3u8_url:'https://media.invalid/fixture.m3u8'}]} };
  assert.ok(path in responses, path);
  const iv=Buffer.alloc(16,42), cipher=crypto.createCipheriv('aes-256-cbc',key,iv);
  return binary(Buffer.concat([iv,cipher.update(zlib.gzipSync(JSON.stringify({status:'y',data:responses[path]}))),cipher.final()]));
}
function invoke(route) { return new Promise(resolve => {
  vm.runInNewContext(script,{ ArrayBuffer, Uint8Array, setTimeout, clearTimeout,
    $request:{method:'GET',url:route.startsWith('https:')?route:endpoint+route},
    $prefs:{valueForKey:k=>prefs[k],setValueForKey:(v,k)=>{prefs[k]=v;return true;}},
    $task:{fetch:async o=>upstream(o)}, $done:resolve
  },{timeout:3000});
}); }
async function json(route) { const r=await invoke(route); const v=JSON.parse(r.body); assert.equal(v.ok,true,v.error); return v; }
(async()=>{
  const health=await json('health'); assert.equal(health.version,'1.0.4'); assert.equal(health.covers,true); assert.equal(requests.length,0);
  const off=await json('list?nav=1&covers=0'); assert.equal(off.data.length,1); assert.equal(off.data[0].cover,''); assert.ok(!requests.some(r=>r.path==='/system/info'));
  const beforePlayback=requests.length;
  const lines=await json('detail?id=fixture&covers=0');
  assert.deepEqual(requests.slice(beforePlayback), [{path:'/movie/detail',data:{id:'fixture',lid:'',referer:''}}]);
  assert.equal(lines.data.cover,'');
  assert.equal(lines.data.streams[0].url,'https://media.invalid/fixture.m3u8');
  const beforeRefresh=Date.now();
  const list=await json('list?nav=1'); assert.equal(list.data.length,1); assert.ok(list.data[0].cover.startsWith(endpoint+'cover?t='));
  const refreshed=JSON.parse(prefs[coverStore]);
  assert.equal(refreshed.key,imgKey);
  assert.ok(refreshed.t>=beforeRefresh && refreshed.t<=Date.now(),'legacy cover key gets a current timestamp');
  const freshRecord=prefs[coverStore];
  const detail=await json('detail?id=fixture'); assert.equal(detail.data.cover,list.data[0].cover); assert.equal(detail.data.duration,'02:05');
  assert.equal(prefs[coverStore],freshRecord,'a fresh cover key and its timestamp are kept');
  assert.equal(requests.filter(r=>r.path==='/system/info').length,1); assert.ok(!requests.some(r=>r.path==='/mock-image'));
  const r=await invoke(list.data[0].cover); assert.equal(r.status,'HTTP/1.1 200 OK'); assert.equal(r.headers['Content-Type'],'image/png'); assert.deepEqual(Buffer.from(r.bodyBytes),png);
  const vlog=await json('list?nav=vlog-18&page=2'); assert.equal(vlog.lastPage,4); assert.deepEqual(requests.at(-1).data,{page:2,canvas:'short',order:'new'});
  await json('list?nav=block-1'); assert.equal(requests.at(-1).data.tag_id,'1771');
  const search=await json('search?q='+encodeURIComponent('测试 & ?')+'&page=2');
  assert.equal(search.lastPage,2); assert.equal(search.data[0].cover,list.data[0].cover);
  assert.deepEqual(requests.slice(-2),[{path:'/search/up',data:{keywords:'测试 & ?',page:2,page_size:4}},{path:'/search/movie',data:{home_id:'author-fixture',page:1,page_size:20}}]);
  assert.equal(requests.filter(r=>r.path==='/system/info').length,1);
  console.log('PASS bundled bridge: cover lazy-load and binary response, ad/dedup, cache, two categories, keyword paging');
})().catch(e=>{console.error(e);process.exitCode=1;});
