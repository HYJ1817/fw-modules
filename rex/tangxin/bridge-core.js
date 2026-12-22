/* TX Rex/QX bridge. Built with pinned CryptoJS 4.2.0 + pako 2.1.0.
 * Only install on your own device. No listening server and no remote deployment.
 * Upstream remains the original author's txscript.pages.dev service, as in tx.conf.
 */
(function () {
'use strict';
var VERSION = '1.0.4';
/* @include cover-core.js */
var covers = TxCoverCore.create();
var SITE = 'txxkl7s60j.com';
var BASE = 'https://txscript.pages.dev/tx/' + SITE + '/txapi';
var STORE = 'tx-rex-qx-session-v1';
var PREFIX = 'https://txscript.pages.dev/tx-rex/v1/';
var CLIENT = {version:'4.81.1',deviceType:'web'};
var MAX_BYTES = 3 * 1024 * 1024;
var saved = null, loginFlight = null;
var finished = false;
var deadline = Date.now() + 20000;
var watchdog = typeof setTimeout === 'function' ? setTimeout(function(){finish({ok:false,error:'QX 桥接总等待超过 20 秒，请检查线路后重试'});},20000) : null;
function active(){if(finished || Date.now() > deadline)throw new Error('QX 桥接已超时，已停止后续请求');}
function send(response) {
  if (finished) return;
  finished = true;
  if(watchdog!==null && typeof clearTimeout==='function')clearTimeout(watchdog);
  $done(response);
}
function finish(obj) {
  send({status:'HTTP/1.1 200 OK',headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-TX-Rex-Bridge':VERSION},body:JSON.stringify(obj)});
}
function wa(bytes) {
  var words=[]; for(var i=0;i<bytes.length;i++) words[i>>>2]=(words[i>>>2]||0)|(bytes[i]<<(24-(i%4)*8));
  return CryptoJS.lib.WordArray.create(words,bytes.length);
}
function bytes(word) {
  var out=new Uint8Array(word.sigBytes); for(var i=0;i<out.length;i++) out[i]=(word.words[i>>>2]>>>(24-(i%4)*8))&255;
  return out;
}
function randomBytes(n) {
  var a=new Uint8Array(n);
  if(typeof crypto!=='undefined' && crypto.getRandomValues) return crypto.getRandomValues(a);
  // QX may not expose a CSPRNG. Experimental fallback only for guest IDs/transport IVs,
  // NOT a credential/key generator or a promise of cryptographic security.
  var seed=String(Date.now())+'|'+Math.random()+'|'+Math.random()+'|'+Math.random();
  var out=bytes(CryptoJS.SHA256(seed));
  for(var i=0;i<n;i++) a[i]=out[i%out.length];
  return a;
}
function uuid() {
  var a=randomBytes(16);a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;
  var s=wa(a).toString();return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20);
}
function query(url) {
  var p=url.indexOf('?'),out={}; if(p<0)return out;
  url.slice(p+1).split('&').forEach(function(pair){var i=pair.indexOf('=');if(i<0)return;
    try{var k=decodeURIComponent(pair.slice(0,i));var v=decodeURIComponent(pair.slice(i+1).replace(/\+/g,' '));out[k]=v;}catch(_){}
  });return out;
}
function state() {
  if(saved)return saved;
  try{saved=JSON.parse($prefs.valueForKey(STORE)||'null');}catch(e){saved=null;}
  if(!saved||saved.site!==SITE||typeof saved.device!=='string'||!saved.device||saved.device.length>128||typeof saved.session!=='string'||!saved.session||saved.session.length>128) saved={site:SITE,device:uuid(),session:uuid().replace(/-/g,''),token:'',expires:0};
  if(typeof saved.token!=='string'||saved.token.length>4096||typeof saved.expires!=='number'||!isFinite(saved.expires)||saved.expires<Date.now())saved.token='';
  return saved;
}
function persist() {if($prefs.setValueForKey(JSON.stringify(saved),STORE)===false)throw new Error('QX 游客会话保存失败，请检查存储状态');}
function rawResponse(r) {
  if(r.bodyBytes!==undefined && r.bodyBytes!==null) {
    if(r.bodyBytes instanceof ArrayBuffer)return new Uint8Array(r.bodyBytes);
    if(Array.isArray(r.bodyBytes))return new Uint8Array(r.bodyBytes);
    if(r.bodyBytes.buffer)return new Uint8Array(r.bodyBytes.buffer,r.bodyBytes.byteOffset||0,r.bodyBytes.byteLength);
  }
  throw new Error('QX 未提供 bodyBytes；请更新 QX 后重试');
}
async function api(path,data,allowLoginRetry) {
  active();
  var st=state(),rid=uuid(),now=String(Math.floor(Date.now()/1000));
  var key=CryptoJS.HmacSHA256(CryptoJS.enc.Hex.parse(rid.replace(/-/g,'')),CryptoJS.enc.Utf8.parse('e0202eee7ef7807f'));
  var iv=wa(randomBytes(16));
  var sentToken=st.token||'';
  var packed=pako.gzip(JSON.stringify({token:sentToken,deviceId:st.device,data:data||{}}));
  var encrypted=CryptoJS.AES.encrypt(wa(packed),key,{iv:iv,mode:CryptoJS.mode.CBC,padding:CryptoJS.pad.Pkcs7}).ciphertext;
  var body=bytes(iv.clone().concat(encrypted));
  var original=SITE+'/txapi'+path;
  var sig=CryptoJS.MD5('2DCiXDoNmuQrJjxktdLPy5cXcVhoC5pw|'+st.session+'|'+rid+'|'+now+'|'+original).toString()+'-'+now;
  var response;
  try{response=await $task.fetch({url:BASE+path,method:'POST',opts:{redirection:false,'skip-cert-verify':false,'auto-cookie':false},headers:{'Content-Type':'application/octet-stream','version':CLIENT.version,'deviceType':CLIENT.deviceType,'time':now,'sign':sig,'requestId':rid,'sessionId':st.session,'Origin':'https://'+SITE,'Referer':'https://'+SITE+'/','User-Agent':'Mozilla/5.0'},bodyBytes:body.buffer});}
  catch(e){throw new Error('上游请求失败；请检查 QX 网络和作者服务是否可达');}
  active();
  if(Number(response.statusCode)!==200)throw new Error('上游 HTTP '+Number(response.statusCode||0));
  var raw=rawResponse(response);
  if(raw.length<32||raw.length>MAX_BYTES||(raw.length-16)%16!==0)throw new Error('上游未返回有效密文');
  var out;
  try{
    var unwrapped=CryptoJS.AES.decrypt({ciphertext:wa(raw.subarray(16))},key,{iv:wa(raw.subarray(0,16)),mode:CryptoJS.mode.CBC,padding:CryptoJS.pad.NoPadding});
    var plain=bytes(unwrapped),pad=plain[plain.length-1];
    if(pad<1||pad>16||pad>plain.length)throw new Error('padding');
    for(var j=plain.length-pad;j<plain.length;j++)if(plain[j]!==pad)throw new Error('padding');
    plain=plain.subarray(0,plain.length-pad);
    var inflater=new pako.Inflate({chunkSize:16384}),chunks=[],length=0;
    inflater.onData=function(chunk){length+=chunk.length;if(length>MAX_BYTES)throw new Error('too large');chunks.push(chunk);};
    var complete=inflater.push(plain,true);if(!complete||inflater.err||!inflater.ended)throw new Error('gzip');
    var inflated=new Uint8Array(length),offset=0;
    chunks.forEach(function(chunk){inflated.set(chunk,offset);offset+=chunk.length;});
    out=JSON.parse(CryptoJS.enc.Utf8.stringify(wa(inflated)));
  }catch(e){throw new Error('响应解密失败；接口协议可能已变化');}
  if(out.status!=='y') {
    if(Number(out.errorCode)===2002&&path!=='/login/device'&&allowLoginRetry!==false){
      if(st.token===sentToken){st.token='';st.expires=0;persist();}
      await login();return api(path,data,false);
    }
    throw new Error('上游拒绝请求（'+String(out.errorCode||'unknown')+'）');
  }
  return out.data;
}
function deviceInfo(){return {line_code:'',channel_code:'',share_code:'',clipboard_text:'',device_info:{browserName:'Safari',language:'zh-CN',userAgent:'Mozilla/5.0',platform:'iPhone'}};}
async function login() {
  var st=state();if(st.token)return;
  if(loginFlight)return loginFlight;
  loginFlight=(async function(){
    var d=await api('/login/device',deviceInfo(),false);
    if(!d||!d.token||!d.user_id)throw new Error('游客登录返回不完整');
    st.token=String(d.token)+'_'+String(d.user_id);st.expires=Date.now()+6*60*60*1000;persist();
  })();
  try{await loginFlight;}finally{loginFlight=null;}
}
function numberPage(value){var n=Number(value||1);if(!Number.isInteger(n)||n<1||n>1000)throw new Error('页码必须是 1–1000 的整数');return n;}
function id(value){value=String(value||'');if(!/^[A-Za-z0-9_-]{1,100}$/.test(value))throw new Error('无效的视频或分类标识');return value;}
function text(value){return value==null?'':String(value);}
function itemsOf(data){
  if(Array.isArray(data))return data;
  if(data&&Array.isArray(data.items))return data.items;
  if(data&&Array.isArray(data.list))return data.list;
  if(data&&Array.isArray(data.data))return data.data;
  return [];
}
var EXTRA_NAV = {
  'vlog-18': {name:'Vlog',filter:{canvas:'short',order:'new'}},
  'block-1': {name:'糖心原创专题',filter:{tag_id:'1771',canvas:'long',order:'new',position:'normal',page_size:24}}
};
async function prepareCovers(enabled) {
  if(!enabled||(covers.isFresh?covers.isFresh():covers.hasKey()))return;
  // A missing or expired image key must not break videos or add a fetch for every row.
  try{covers.setSystem(await api('/system/info',deviceInfo()));}catch(_){}
}
function videos(data,withCovers){
  var out=[],seen=Object.create(null);
  function visit(input, depth){
    if(depth>5)return;
    itemsOf(input).forEach(function(item){
      if(!item||item.type==='ad')return;
      if(Array.isArray(item.items)){visit(item.items,depth+1);return;}
      if(!item.id||!item.name)return;
      var key=String(item.id);if(seen[key])return;seen[key]=true;
      out.push({id:key,title:text(item.name),cover:withCovers?covers.url(item.img):'',duration:text(item.duration)});
    });
  }
  visit(data,0);
  return out;
}
function safeStream(u){
  if(typeof u!=='string'||!u)return '';
  if(u.indexOf('/txapi/')===0)u='https://txscript.pages.dev/tx/'+SITE+u;
  if(u.indexOf('//')===0)u='https:'+u;
  if(/[\s\u0000-\u001f\u007f\\]/.test(u))return '';
  var match=/^https:\/\/([^/?#]+)([/?#].*)?$/i.exec(u);if(!match)return '';
  var host=match[1].toLowerCase().replace(/:443$/,'').replace(/\.$/,'');
  if(!/^[a-z0-9.-]+$/.test(host)||host.indexOf('@')!==-1||host==='localhost'||/\.(localhost|local)$/.test(host)||/^[0-9.]+$/.test(host)||/^0x[0-9a-f]+$/.test(host))return '';
  if(host==='txscript.pages.dev' && /^\/tx-rex(?:\/|$)/.test(match[2]||'/'))return '';
  return u;
}
async function run(){
  var url=String($request.url||'');
  if(url.indexOf(PREFIX)!==0)throw new Error('入口路径不匹配');
  if(String($request.method||'GET').toUpperCase()!=='GET')throw new Error('仅接受 GET 请求');
  var action=url.slice(PREFIX.length).split('?')[0],q=query(url);
  if(action==='health')return {ok:true,bridge:'tx-rex-qx',version:VERSION,upstream:'original-author-worker',covers:true};
  if(['nav','list','detail','search'].indexOf(action)<0)throw new Error('不支持的操作');
  var page=numberPage(q.page),nav=action==='list'?id(q.nav||'1'):'',vid=action==='detail'?id(q.id):'';
  if(action==='search'&&(!q.q||!q.q.trim()||q.q.length>80))throw new Error('搜索词须为 1–80 个字符');
  await login();
  if(action==='nav'){
    var sys=await api('/system/info',deviceInfo());
    try{covers.setSystem(sys);}catch(_){}
    var items=itemsOf(sys.movie_nav).filter(function(v){return v.id&&String(v.id)!=='-1';}).map(function(v){return {id:text(v.id),name:text(v.name)};});
    return {ok:true,data:items.concat(Object.keys(EXTRA_NAV).map(function(key){return {id:key,name:EXTRA_NAV[key].name};}))};
  }
  var withCovers=q.covers!=='0';
  if(action==='search'){
    // 上游只有创作者维度搜索:/search/up(keywords)。/search/movie 的 keyword 被服务端忽略。
    // 命中后逐创作者拉其作品;无命中返回空,绝不回退成全站最新列表。
    var keyword=text(q.q).trim();
    var ups=await api('/search/up',{keywords:keyword,page:page,page_size:4});
    var seenCreator=Object.create(null),creators=[];
    itemsOf(ups).forEach(function(u){
      if(!u||typeof u.id!=='string'&&typeof u.id!=='number')return;
      var uid=String(u.id);
      if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||seenCreator[uid])return;
      seenCreator[uid]=true;creators.push({id:uid,name:text(u.nickname)||'未知创作者'});
    });
    // 有界并发；上游若忽略 page_size，不静默截断整页创作者。
    var lastPage=Number(ups&&ups.last_page)||undefined;
    if(creators.length>12)throw new Error('匹配的创作者过多，请输入更完整的昵称');
    if(!creators.length)return {ok:true,data:[],searchMeta:{kind:'creator',hits:0},lastPage:lastPage};
    var all=[],seenWork=Object.create(null),groups=[];
    for(var ci=0;ci<creators.length;ci+=4){
      var batch=await Promise.all(creators.slice(ci,ci+4).map(async function(c){
        return {name:c.name,works:await api('/search/movie',{home_id:c.id,page:1,page_size:20})};
      }));
      groups=groups.concat(batch);
    }
    if(withCovers&&groups.some(function(g){return itemsOf(g.works).length;}))await prepareCovers(true);
    groups.forEach(function(g){
      videos(g.works,withCovers).slice(0,20).forEach(function(v){
        if(seenWork[v.id])return;seenWork[v.id]=true;
        v.creator=g.name;all.push(v);
      });
    });
    return {ok:true,data:all,searchMeta:{kind:'creator',hits:creators.length,works:all.length},lastPage:lastPage};
  }
  if(action==='list'){
    var extra=Object.prototype.hasOwnProperty.call(EXTRA_NAV,nav)?EXTRA_NAV[nav]:null;
    var data=extra?await api('/search/movie',Object.assign({page:page},extra.filter))
      :await api('/movie/navBlock',{id:nav,page:page});
    if(itemsOf(data).length)await prepareCovers(withCovers);
    return {ok:true,data:videos(data,withCovers),lastPage:Number(data&&data.last_page)||undefined};
  }
  var d=await api('/movie/detail',{id:vid,lid:'',referer:''});
  if(!d)throw new Error('详情为空');
  var streams=itemsOf(d.play_links).map(function(link){return {name:text(link.name||link.code||'线路'),url:safeStream(link.m3u8_url),headers:{Referer:'https://www.baidu.com'}};}).filter(function(link){return !!link.url;});
  if(!streams.length)throw new Error('该视频未返回可用线路');
  await prepareCovers(withCovers);
  return {ok:true,data:{id:vid,title:text(d.name),description:text(d.description),duration:text(d.duration),cover:withCovers?covers.url(d.img):'',streams:streams}};
}
if(covers.isRequest($request.url)) {
  covers.handle($request).then(send,function(){send({status:'HTTP/1.1 502 Bad Gateway',headers:{'Cache-Control':'no-store'},body:''});});
} else {
  run().then(finish).catch(function(e){finish({ok:false,error:e&&e.message?e.message:'QX 桥接执行失败'});});
}
})();
