/* 足控社 Rex/QX local bridge v0.3.0. Pool data is embedded locally and must not be published. */
(function () {
'use strict';
var VERSION='0.3.0';
var PREFIX='https://txscript.pages.dev/zukong-rex/v1/';
var STORE='zukong-rex-qx-pool-v1';
var APP_KEY='gjiiNwRzp3yFiBDRmyz0NK7oz1Lz8jnd';
var ORIGIN='https://ios.zks03.cc';
var DID='H5zukongrex0001';
var UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
var BASES=['https://apiv2.bananami.xyz/appapi','https://svc.grapefruitmac.xyz/appapi','https://core.orangeni.xyz/appapi','https://gg3wsgo8.527142.xyz/appapi'];
var POOL=__POOL_JSON__;
var MAX_SCAN=24;
var MAX_MS=18000;
var MAP_TTL=90*60*1000;
var done=false;
var started=Date.now();
var timer=typeof setTimeout==='function'?setTimeout(function(){finish({ok:false,error:'桥接处理超时，请重试'});},MAX_MS):null;
function finish(obj){if(done)return;done=true;if(timer!==null&&typeof clearTimeout==='function')clearTimeout(timer);$done({status:'HTTP/1.1 200 OK',headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-ZK-Rex-Bridge':VERSION},body:JSON.stringify(obj)});}
function fail(msg){throw new Error(msg);}
function active(){if(done||Date.now()-started>MAX_MS-300)fail('桥接处理超时');}
function loadState(){var s=null;try{s=JSON.parse($prefs.valueForKey(STORE)||'null');}catch(_){}if(!s||typeof s!=='object'||Array.isArray(s))s={next:0,bad:{},selected:{}};if(!Number.isInteger(s.next)||s.next<0)s.next=0;if(!s.bad||typeof s.bad!=='object')s.bad={};if(!s.selected||typeof s.selected!=='object')s.selected={};return s;}
var state=loadState();
function save(){if($prefs.setValueForKey(JSON.stringify(state),STORE)===false)fail('QX 本地号池状态保存失败');}
function escapeText(v,max){var s=String(v==null?'':v).replace(/[\u0000-\u001f\u007f]/g,' ').trim();return max?s.slice(0,max):s;}
function id(v){var s=String(v==null?'':v);if(!/^[0-9]{1,18}$/.test(s))fail('无效视频标识');return s;}
function query(url){var out={},p=url.indexOf('?');if(p<0)return out;url.slice(p+1).split('&').forEach(function(x){var i=x.indexOf('=');if(i<0)return;try{out[decodeURIComponent(x.slice(0,i))]=decodeURIComponent(x.slice(i+1).replace(/\+/g,' '));}catch(_){}});return out;}
function form(obj){var a=[];Object.keys(obj).forEach(function(k){a.push(encodeURIComponent(k)+'='+encodeURIComponent(String(obj[k])));});return a.join('&');}
function device(){return JSON.stringify({did:DID,fingerprint:'rex',platform:'web',brand:'',model:'',system:'web',screen:'390x844'});}
function parseBody(r){var x=r&&r.body;if(typeof x!=='string')fail('QX 未返回可读的 JSON 文本');try{return JSON.parse(x.replace(/^\uFEFF/,''));}catch(_){fail('站点响应不是有效 JSON');}}
async function fetchOne(url,method,body){active();var req={url:url,method:method,opts:{redirection:false,'skip-cert-verify':false,'auto-cookie':false},headers:{'Accept':'application/json','User-Agent':UA,'Origin':ORIGIN,'Referer':ORIGIN+'/'}};if(body!==undefined){req.body=form(body);req.headers['Content-Type']='application/x-www-form-urlencoded'}var r;try{r=await $task.fetch(req);}catch(_){throw new Error('网络请求失败');}active();return r;}
async function api(path,data){var last='上游暂不可用';for(var i=0;i<BASES.length;i++){active();var r;try{r=await fetchOne(BASES[i]+path+'/appkey/'+APP_KEY,'POST',data||{});}catch(e){last=e.message||last;continue;}var status=Number(r.statusCode||0);if(status>=500){last='上游 HTTP '+status;continue;}if(status>=400)fail('上游 HTTP '+status);var j=parseBody(r);if(!j||typeof j!=='object')fail('上游响应格式不符');if(Number(j.Code)!==200){var msg=escapeText(j.Msg,120)||('上游接口错误 '+String(j.Code));var e=new Error(msg);e.code=Number(j.Code);throw e;}state.base=BASES[i];return j.Data||{};}fail(last);}
function urlFor(videoId,uid){var q='video_id='+encodeURIComponent(videoId)+'&uid='+encodeURIComponent(uid)+'&token='+encodeURIComponent('0'.repeat(40))+'&_t='+Date.now()+'&line_index=0';return (state.base||BASES[0])+'/getVideoStream/appkey/'+APP_KEY+'/stream/index.m3u8?'+q;}
function priceOf(d){var i=d&&d.videoInfo||{};return Number((d&&d.price)||i.gold||0)||0;}
function bought(d){var i=d&&d.videoInfo||{};return Number((d&&d.alreadyBuy)||i.alreadyBuy||0)===1||(d&&d.isBuy===true)||(i.isBuy===true);}
function allowed(d){return priceOf(d)<=0||bought(d);}
function validPool(){var now=Math.floor(Date.now()/1000);return POOL.filter(function(x){return Array.isArray(x)&&/^\d{1,18}$/.test(String(x[0]))&&Number(x[1])>now+600;});}
async function detailAs(videoId,uid){var d=await api('/detail',{videoId:Number(videoId),userId:String(uid),did:DID,sys:'web'});if(!d||!d.videoInfo)fail('站点详情缺少 videoInfo');return d;}
function selected(videoId){var v=state.selected[videoId];if(!v||typeof v.uid!=='string'||Number(v.until)<=Date.now())return null;var ok=POOL.some(function(x){return String(x[0])===v.uid&&Number(x[1])>Math.floor(Date.now()/1000)+600;});return ok?v.uid:null;}
function remember(videoId,uid){state.selected[videoId]={uid:String(uid),until:Date.now()+MAP_TTL};var keys=Object.keys(state.selected);if(keys.length>120){keys.sort(function(a,b){return Number(state.selected[a].until)-Number(state.selected[b].until);});while(keys.length>100)delete state.selected[keys.shift()];}save();}
function candidateList(){var p=validPool(),now=Date.now(),out=[];if(!p.length)return out;var start=state.next%p.length;for(var n=0;n<p.length&&out.length<MAX_SCAN;n++){var idx=(start+n)%p.length,uid=String(p[idx][0]),until=Number(state.bad[uid]||0);if(until>now)continue;out.push({uid:uid,index:idx});}return out;}
async function choose(videoId){var existing=selected(videoId);if(existing){try{var old=await detailAs(videoId,existing);if(allowed(old))return {detail:old,uid:existing};delete state.selected[videoId];save();}catch(e){if(Number(e.code)===401||Number(e.code)===403){state.bad[existing]=Date.now()+60*60*1000;delete state.selected[videoId];save();}else if(Date.now()-started>MAX_MS-1000)throw e;}}
var candidates=candidateList(),last=null;if(!candidates.length)fail('没有未过期且可用的号池 UID');
for(var i=0;i<candidates.length;i++){active();var c=candidates[i];try{var d=await detailAs(videoId,c.uid);last=d;state.next=(c.index+1)%Math.max(1,validPool().length);if(allowed(d)){remember(videoId,c.uid);return {detail:d,uid:c.uid};}}catch(e){if(Number(e.code)===401||Number(e.code)===403){state.bad[c.uid]=Date.now()+60*60*1000;save();}else if(Date.now()-started>MAX_MS-1000)break;}}
if(last){return {detail:last,uid:'',locked:true};}fail('号池暂时无法读取详情，请检查 QX 网络后重试');}
async function run(){var requestUrl=String($request.url||'');if(requestUrl.indexOf(PREFIX)!==0)fail('入口路径不匹配');if(String($request.method||'GET').toUpperCase()!=='GET')fail('仅接受 GET');var action=requestUrl.slice(PREFIX.length).split('?')[0],q=query(requestUrl);if(action==='health'){var pool=validPool();return {ok:true,data:{bridge:'zukong-rex-qx',version:VERSION,activeCandidates:pool.length}};}if(action!=='detail'&&action!=='play')fail('不支持的操作');var videoId=id(q.id);var chosen=await choose(videoId);if(action==='detail')return {ok:true,data:{detail:chosen.detail,streamUrl:chosen.uid?urlFor(videoId,chosen.uid):'',locked:!!chosen.locked}};if(!chosen.uid||!allowed(chosen.detail))return {ok:true,data:{locked:true,detail:chosen.detail,streamUrl:''}};return {ok:true,data:{locked:false,streamUrl:urlFor(videoId,chosen.uid)}};}
run().then(function(x){finish(x);},function(e){finish({ok:false,error:escapeText(e&&e.message,240)||'足控社 QX 桥接失败'});});
})();
