/* Maintained snapshot of the previously distributed adapter.
 * The original pre-adaptation source is unavailable in this repository.
 * Update this file; scripts/build-standalone.js generates the widget.
 */
var WidgetMetadata = {
  id: "hyj1817.bitchlives.home",
  title: "Bitch Lives",
  description: "Bitch Lives",
  author: "上游：VEUS（收录整理 HYJ1817）",
  site: "http://api.maiyoux.com",
  icon: "https://cdn.jsdelivr.net/gh/HYJ1817/fw-modules@main/icon.png",
  version: "1.0.2",
  requiredVersion: "0.0.1",
  modules: [
    {
      title: "碧池直播",
      requiresWebView: false,
      id: "lives",
      type: "video",
      functionName: "getVideos",
      params: [
        {
          name: "category",
          title: "类型",
          type: "enumeration",
          enumOptions: [
            { title: "卡哇伊", value: "jsonkawayi" },
            { title: "咪狐", value: "jsonmihu" },
            { title: "花蝴蝶", value: "jsonhuahudie" },
            { title: "蜜桃", value: "jsonmitao" },
            { title: "番茄社区", value: "jsonfanjiashequ" },
            { title: "LOVE", value: "jsonLOVE" },
            { title: "小妲己", value: "jsonxiaodaji" },
            { title: "77直播", value: "json77zhibo" },
            { title: "依依", value: "jsonyiyi" },
            { title: "日出", value: "jsonrichu" },
            { title: "彩虹", value: "jsoncaihong" },
            { title: "久久", value: "jsonjiujiu" },
            { title: "亚米", value: "jsonyami" },
            { title: "蝶恋", value: "jsondielian" },
            { title: "夜妖姬", value: "jsonyeyaoji" },
            { title: "套路", value: "jsontaolu" },
            { title: "樱花", value: "jsonyinghua" },
            { title: "享色", value: "jsonxiangse" },
            { title: "红浪漫", value: "jsonhonglangman" },
            { title: "金鱼", value: "jsonjinyu" },
            { title: "桃花", value: "jsontaohua" },
            { title: "花房", value: "jsonhuafang" },
            { title: "小仙女", value: "jsonxiaoxiannv" },
            { title: "视觉秀", value: "jsonshijuexiu" },
            { title: "小天使", value: "jsonxiaotianshi" },
            { title: "一直播", value: "jsonyizhibo" },
            { title: "彩云", value: "jsoncaiyun" },
            { title: "暗语", value: "jsonanyu" },
            { title: "咪咪", value: "jsonmimi" },
            { title: "娇媚", value: "jsonjiaomei" },
            { title: "黄瓜", value: "jsonhuanggua" },
            { title: "色趣", value: "jsonsequ" },
            { title: "糯米", value: "jsonnuomi" },
            { title: "小蜜蜂", value: "jsonxiaomifeng" },
            { title: "小红帽", value: "jsonxiaohongmao" },
            { title: "桃花运", value: "jsontaohuayun" },
            { title: "苦瓜", value: "jsonkugua" },
            { title: "爱爱你", value: "jsonaiaini" },
            { title: "樱花雨i", value: "jsonyinghuayui" },
            { title: "盘他", value: "jsonpanta" },
            { title: "夜色", value: "jsonyese" },
            { title: "蝴蝶", value: "jsonhudie" },
            { title: "小天仙", value: "jsonxiaotianxian" },
            { title: "杏趣", value: "jsonxingqu" },
            { title: "小坏蛋", value: "jsonxiaohuaidan" },
            { title: "飘雪", value: "jsonpiaoxue" },
            { title: "樱桃", value: "jsonyingtao" },
            { title: "奥斯卡", value: "jsonaosika" },
            { title: "卡路里", value: "jsonkaluli" },
            { title: "红高粱", value: "jsonhonggaoliang" },
            { title: "付宝", value: "jsonfubao" },
            { title: "小黄书", value: "jsonxiaohuangshu" },
            { title: "二嫂", value: "jsonersao" },
            { title: "花果山", value: "jsonhuaguoshan" },
            { title: "云鹿", value: "jsonyunlu" },
            { title: "菠萝", value: "jsonboluo" },
            { title: "星宝贝", value: "jsonxingbaobei" },
            { title: "夜艳", value: "jsonyeyan" },
            { title: "七仙女s", value: "jsonqixiannus" },
            { title: "夜来香", value: "jsonyelaixiang" },
            { title: "爱零", value: "jsonailing" },
            { title: "十八禁", value: "jsonshibajin" },
            { title: "兰桂坊", value: "jsonlanguifang" },
            { title: "Dancelife", value: "jsonDancelife" },
            { title: "小萌猪", value: "jsonxiaomengzhu" },
            { title: "蝴蝶飞", value: "jsonhudiefei" },
            { title: "幽梦", value: "jsonyoumeng" },
            { title: "丽柜厅", value: "jsonliguiting" },
            { title: "蛟龙", value: "jsonjiaolong" },
            { title: "颜如玉", value: "jsonyanruyu" },
            { title: "橙秀", value: "jsonchengxiu" },
            { title: "豹娱l", value: "jsonbaoyul" },
            { title: "小花螺", value: "jsonxiaohualuo" },
            { title: "皇后", value: "jsonhuanghou" },
            { title: "心之恋", value: "jsonxinzhilian" },
            { title: "欧美FEATURED", value: "jsonoumeiFEATURED" },
            { title: "欧美FEMALE", value: "jsonoumeiFEMALE" },
            { title: "欧美MALE", value: "jsonoumeiMALE" },
            { title: "欧美COUPLE", value: "jsonoumeiCOUPLE" },
            { title: "欧美TRANS", value: "jsonoumeiTRANS" },
            { title: "台妹l", value: "jsontaimeil" },
            { title: "爱恋", value: "jsonailian" },
            { title: "903娱乐", value: "json903yule" },
            { title: "九尾狐", value: "jsonjiuweihu" },
            { title: "尤物岛", value: "jsonyouwudao" },
            { title: "坦克", value: "jsontanke" },
            { title: "好基友", value: "jsonhaojiyou" },
            { title: "夜女郎", value: "jsonyenulang" },
            { title: "娇喘", value: "jsonjiaochuan" },
            { title: "芒果派", value: "jsonmangguopai" },
            { title: "媚颜", value: "jsonmeiyan" },
            { title: "风流", value: "jsonfengliu" },
            { title: "夜律", value: "jsonyelu" },
            { title: "玲珑", value: "jsonlinglong" },
            { title: "浴火", value: "jsonyuhuo" },
            { title: "翠鸟", value: "jsoncuiniao" },
            { title: "幸运星", value: "jsonxingyunxing" },
            { title: "她秀", value: "jsontaxiu" },
            { title: "招财猫", value: "jsonzhaocaimao" },
            { title: "双碟", value: "jsonshuangdie" },
            { title: "糖果", value: "jsontangguo" },
            { title: "么么哒", value: "jsonmemeda" },
            { title: "小性感", value: "jsonxiaoxinggan" },
            { title: "小喵宠", value: "jsonxiaomiaochong" },
            { title: "兔女郎", value: "jsontunulang" },
            { title: "睡美人", value: "jsonshuimeiren" },
            { title: "金呗", value: "jsonjinbei" },
            { title: "美夕", value: "jsonmeixi" },
            { title: "小妖", value: "jsonxiaoyao" },
            { title: "约直播", value: "jsonyuezhibo" },
            { title: "花仙子", value: "jsonhuaxianzi" },
            { title: "土豪", value: "jsontuhao" },
            { title: "红妆", value: "jsonhongzhuang" },
            { title: "妞妞", value: "jsonniuniu" },
            { title: "艳后", value: "jsonyanhou" },
            { title: "moon", value: "jsonmoon" },
            { title: "蓝猫", value: "jsonlanmao" },
            { title: "美人妆", value: "jsonmeirenzhuang" },
            { title: "入巷", value: "jsonruxiang" },
            { title: "持久男", value: "jsonchijiunan" },
            { title: "倾心", value: "jsonqingxin" },
            { title: "小精灵", value: "jsonxiaojingling" },
            { title: "偶遇", value: "jsonouyu" },
            { title: "灰灰", value: "jsonhuihui" },
            { title: "猫头鹰", value: "jsonmaotouying" },
            { title: "喜欢你", value: "jsonxihuanni" },
            { title: "夜纯", value: "jsonyechun" },
            { title: "杏播", value: "jsonxingbo" },
            { title: "名流", value: "jsonmingliu" },
            { title: "小辣椒", value: "jsonxiaolajiao" },
            { title: "蚊香社", value: "jsonwenxiangshe" },
            { title: "牵手", value: "jsonqianshou" },
            { title: "情趣", value: "jsonqingqu" }
          ]
        }
      ]
    }
  ]
};

async function getVideosRaw(params = {}) {
  try {
    // 1. 参数验证
    if (!params.category) {
      throw new Error("缺少必要参数: category");
    }

    // 2. 构建请求URL
    const url = `http://api.maiyoux.com:81/mf/${params.category}.txt`;
    console.log('[视频获取] 请求URL:', url);

    // 3. 发送请求
    const response = await Widget.http.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 4.4.2; OPPO R11 Build/NMF26X) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/30.0.0.0 Mobile Safari/537.36',
        "Content-Type": "application/octet-stream"
      }
    });

    // 4. 响应数据验证
    if (!response?.data) {
      throw new Error("API返回空数据");
    }

    // 5. 数据结构验证（兼容宿主返回 JSON 字符串的情况）
    let payload = response.data;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch (e) { throw new Error("接口返回的不是 JSON"); }
    }
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.zhubo)) {
      throw new Error("无效的数据格式");
    }

    // 6. 数据转换与过滤
    const videos = payload.zhubo
      .filter(item => item.address && item.title) // 过滤无效条目
      .map(item => ({
        id: item.address,
        type: "url",
        link: item.address,
        mediaType: "movie",
        title: item.title.trim(),
        posterPath: item.img || '', 
        videoUrl: item.address,
        playerType: "ijk",
        customHeaders: {
          "User-Agent": "Mozilla/5.0 (Linux; Android 4.4.2; OPPO R11) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/30.0.0.0 Mobile Safari/537.36",
          "Referer": "http://api.maiyoux.com/"
        }
      }));

    if (videos.length === 0) {
      console.warn('警告: 过滤后视频列表为空');
    }

    return videos;

  } catch (error) {
    throw new Error(`视频获取失败: ${error.message}`);
  }
}

function livesNotice(message) {
  return [{
    id: "lives-notice",
    type: "video",
    link: "lives-notice",
    mediaType: "movie",
    title: "碧池直播：" + String(message || "暂无内容").slice(0, 60),
    seriesName: "碧池直播",
    description: "只是提示，点开没有内容；换一个平台或稍后重试"
  }];
}
async function getVideos(params = {}) {
  var category = String((params && params.category) || "");
  try {
    var out = await getVideosRaw(params);
    if (!out || !out.length) return livesNotice(livesName(category) + " 当前没有主播在线");
    return out;
  } catch (error) {
    var message = String((error && error.message) || "请求失败").replace(/^视频获取失败[:：]s*/, "");
    console.log("FW bitchlives 平台 " + category + " 失败: " + message);
    return livesNotice(livesName(category) + " " + message);
  }
}

var LIVES_NAMES = {"jsonkawayi": "卡哇伊", "jsonmihu": "咪狐", "jsonhuahudie": "花蝴蝶", "jsonmitao": "蜜桃", "jsonfanjiashequ": "番茄社区", "jsonLOVE": "LOVE", "jsonxiaodaji": "小妲己", "json77zhibo": "77直播", "jsonyiyi": "依依", "jsonrichu": "日出", "jsoncaihong": "彩虹", "jsonjiujiu": "久久", "jsonyami": "亚米", "jsondielian": "蝶恋", "jsonyeyaoji": "夜妖姬", "jsontaolu": "套路", "jsonyinghua": "樱花", "jsonxiangse": "享色", "jsonhonglangman": "红浪漫", "jsonjinyu": "金鱼", "jsontaohua": "桃花", "jsonhuafang": "花房", "jsonxiaoxiannv": "小仙女", "jsonshijuexiu": "视觉秀", "jsonxiaotianshi": "小天使", "jsonyizhibo": "一直播", "jsoncaiyun": "彩云", "jsonanyu": "暗语", "jsonmimi": "咪咪", "jsonjiaomei": "娇媚", "jsonhuanggua": "黄瓜", "jsonsequ": "色趣", "jsonnuomi": "糯米", "jsonxiaomifeng": "小蜜蜂", "jsonxiaohongmao": "小红帽", "jsontaohuayun": "桃花运", "jsonkugua": "苦瓜", "jsonaiaini": "爱爱你", "jsonyinghuayui": "樱花雨i", "jsonpanta": "盘他", "jsonyese": "夜色", "jsonhudie": "蝴蝶", "jsonxiaotianxian": "小天仙", "jsonxingqu": "杏趣", "jsonxiaohuaidan": "小坏蛋", "jsonpiaoxue": "飘雪", "jsonyingtao": "樱桃", "jsonaosika": "奥斯卡", "jsonkaluli": "卡路里", "jsonhonggaoliang": "红高粱", "jsonfubao": "付宝", "jsonxiaohuangshu": "小黄书", "jsonersao": "二嫂", "jsonhuaguoshan": "花果山", "jsonyunlu": "云鹿", "jsonboluo": "菠萝", "jsonxingbaobei": "星宝贝", "jsonyeyan": "夜艳", "jsonqixiannus": "七仙女s", "jsonyelaixiang": "夜来香", "jsonailing": "爱零", "jsonshibajin": "十八禁", "jsonlanguifang": "兰桂坊", "jsonDancelife": "Dancelife", "jsonxiaomengzhu": "小萌猪", "jsonhudiefei": "蝴蝶飞", "jsonyoumeng": "幽梦", "jsonliguiting": "丽柜厅", "jsonjiaolong": "蛟龙", "jsonyanruyu": "颜如玉", "jsonchengxiu": "橙秀", "jsonbaoyul": "豹娱l", "jsonxiaohualuo": "小花螺", "jsonhuanghou": "皇后", "jsonxinzhilian": "心之恋", "jsonoumeiFEATURED": "欧美FEATURED", "jsonoumeiFEMALE": "欧美FEMALE", "jsonoumeiMALE": "欧美MALE", "jsonoumeiCOUPLE": "欧美COUPLE", "jsonoumeiTRANS": "欧美TRANS", "jsontaimeil": "台妹l", "jsonailian": "爱恋", "json903yule": "903娱乐", "jsonjiuweihu": "九尾狐", "jsonyouwudao": "尤物岛", "jsontanke": "坦克", "jsonhaojiyou": "好基友", "jsonyenulang": "夜女郎", "jsonjiaochuan": "娇喘", "jsonmangguopai": "芒果派", "jsonmeiyan": "媚颜", "jsonfengliu": "风流", "jsonyelu": "夜律", "jsonlinglong": "玲珑", "jsonyuhuo": "浴火", "jsoncuiniao": "翠鸟", "jsonxingyunxing": "幸运星", "jsontaxiu": "她秀", "jsonzhaocaimao": "招财猫", "jsonshuangdie": "双碟", "jsontangguo": "糖果", "jsonmemeda": "么么哒", "jsonxiaoxinggan": "小性感", "jsonxiaomiaochong": "小喵宠", "jsontunulang": "兔女郎", "jsonshuimeiren": "睡美人", "jsonjinbei": "金呗", "jsonmeixi": "美夕", "jsonxiaoyao": "小妖", "jsonyuezhibo": "约直播", "jsonhuaxianzi": "花仙子", "jsontuhao": "土豪", "jsonhongzhuang": "红妆", "jsonniuniu": "妞妞", "jsonyanhou": "艳后", "jsonmoon": "moon", "jsonlanmao": "蓝猫", "jsonmeirenzhuang": "美人妆", "jsonruxiang": "入巷", "jsonchijiunan": "持久男", "jsonqingxin": "倾心", "jsonxiaojingling": "小精灵", "jsonouyu": "偶遇", "jsonhuihui": "灰灰", "jsonmaotouying": "猫头鹰", "jsonxihuanni": "喜欢你", "jsonyechun": "夜纯", "jsonxingbo": "杏播", "jsonmingliu": "名流", "jsonxiaolajiao": "小辣椒", "jsonwenxiangshe": "蚊香社", "jsonqianshou": "牵手", "jsonqingqu": "情趣"};
function livesName(category) { return LIVES_NAMES[category] || category || "该平台"; }
