const assert=require("assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.resolve(__dirname,"..");
const jsdom=require(path.join(ROOT,"node_modules/jsdom")),JQ=fs.readFileSync(path.join(ROOT,"node_modules/jquery/dist/jquery.js"),"utf8");
function htmlLoad(h){const d=new jsdom.JSDOM(String(h||"<html></html>"),{runScripts:"outside-only"});d.window.eval(JQ);return d.window.jQuery;}
function load(file,responses){
  const requested=[];
  const ctx={console:{log(){}},Date,JSON,Math,Promise,String,Number,Object,Array,Error,RegExp,setTimeout,encodeURIComponent,decodeURIComponent,parseInt,parseFloat,isNaN,
   Widget:{http:{get:async(u,o={})=>{requested.push({url:u,headers:o.headers||{}});
     const hit=Object.keys(responses||{}).find(k=>u.indexOf(k)>=0);return {data:hit?responses[hit]:({length:1})&&"x",status:200};}},html:{load:htmlLoad},sharedCache:null,storage:null}};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(ROOT,"widgets",file),"utf8"),ctx,{filename:file});
  ctx.__requested=requested;return ctx;
}
const LIST='<html><body><div class="thumbnail"><a href="/dm265/cn/abc-123"><img src="https://fourhoi.com/x.jpg" alt="测试片"></a></div></body></html>'.padEnd(12000," ");
(async()=>{
  const h=load("missav.js",{"/dm265/cn/chinese-subtitle":LIST});
  await h.loadChineseSubtitle({page:"1",site:"ws"});
  const asked=h.__requested.filter(x=>/chinese-subtitle/.test(x.url));
  assert.ok(/^https:\/\/missav\.ws\//.test(asked[0].url), "首个请求应发往 missav.ws: "+asked[0].url);
  assert.ok(/missav\.ws/.test(asked[0].headers.Referer||""), "Referer 也应跟随站点: "+asked[0].headers.Referer);

  const h2=load("missav.js",{"/dm265/cn/chinese-subtitle":LIST});
  await h2.loadChineseSubtitle({page:"1",site:"custom",custom_site:"https://missav.live/"});
  const asked2=h2.__requested.filter(x=>/chinese-subtitle/.test(x.url));
  assert.ok(/^https:\/\/missav\.live\//.test(asked2[0].url), "自定义站点应生效: "+asked2[0].url);

  const res=load("missav-resource.js",{"/dm265/cn/abc-123":'<html>'.padEnd(2000," ")+'<script>var u="https://surrit.com/x/playlist.m3u8";</script>'});
  res.Widget.http.get=async(u)=>({data:'#EXTM3U\nhttps://surrit.com/x/v.m3u8\n',status:200});
  const out=await res.loadResource({link:"https://missav.ws/dm265/cn/abc-123",probing:"off"});
  assert.ok(Array.isArray(out));
  console.log("missav site-switch tests passed");
})().catch(e=>{console.error(e);process.exit(1)});

// --- 1.4.0：详情页解包取线路 / og:image 海报 / text-secondary 简介 ---
const PACKED = "eval(function(p,a,c,k,e,d){e=function(c){return c.toString(36)};if(!''.replace(/^/,String)){while(c--){d[c.toString(a)]=k[c]||c.toString(a)}k=[function(e){return d[e]}];e=function(){return'\\\\w+'};c=1};while(c--){if(k[c]){p=p.replace(new RegExp('\\\\b'+e(c)+'\\\\b','g'),k[c])}}return p}('g=\\'8://c-7.6/5-4-3-2-1/f.0\\';e=\\'8://c-7.6/5-4-3-2-1/d/9.0\\';b=\\'8://c-7.6/5-4-3-2-1/a/9.0\\';',17,17,'m3u8|366125cb19a0|b5f5|4099|9989|38c8dc5b|mrstcdn.store|surrit|https|video|1080p|source1280||720p|source842|playlist|source'.split('|'),0,{}))";
const DETAIL_HTML = ('<html><head><meta property="og:title" content="MIHD-016 测试片">' +
  '<meta property="og:image" content="https://d-surrit.mrstcdn.store/mihd-016/cover-n.jpg"></head><body>' +
  '<h1>MIHD-016 测试片</h1>' +
  '<div class="text-secondary"><span>发行日期:</span><time>2026-12-10</time></div>' +
  '<div class="text-secondary"><span>番号:</span><span>MIHD-016</span></div>' +
  '<div class="text-secondary"><span>女优:</span><a>纯白彩永</a></div>' +
  '<script>' + PACKED + '</script>' + ' '.repeat(52000) + '</body></html>');
(async () => {
  const d = load("missav.js", {});
  d.Widget.http.get = async () => ({ data: DETAIL_HTML, status: 200 });
  const detail = await d.loadDetail("https://missav.fans/cn/mihd-016");
  assert.strictEqual(detail.posterPath, "https://d-surrit.mrstcdn.store/mihd-016/cover-n.jpg");
  assert.ok(/c-surrit\.mrstcdn\.store\/38c8dc5b-9989-4099-b5f5-366125cb19a0\/720p\/video\.m3u8/.test(detail.videoUrl), "默认应选 720p: " + detail.videoUrl);
  assert.ok(/发行日期/.test(detail.description) && /女优/.test(detail.description), "简介应含元数据: " + detail.description);
  const d2 = load("missav.js", {});
  d2.Widget.http.get = async () => ({ data: DETAIL_HTML, status: 200 });
  const detail2 = await d2.loadDetail({ link: "https://missav.fans/cn/mihd-016", quality: "1080p" });
  assert.ok(/1080p\/video\.m3u8/.test(detail2.videoUrl), "画质偏好 1080p 应生效: " + detail2.videoUrl);
  const d3 = load("missav.js", {});
  d3.Widget.http.get = async () => ({ data: DETAIL_HTML, status: 200 });
  const detail3 = await d3.loadDetail({ link: "https://missav.fans/cn/mihd-016", quality: "auto" });
  assert.ok(/playlist\.m3u8/.test(detail3.videoUrl), "画质偏好 auto 应选 master: " + detail3.videoUrl);
  console.log("missav detail(1.4.0) tests passed");
})().catch(e=>{console.error(e);process.exit(1)});
