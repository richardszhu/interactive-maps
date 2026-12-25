// English Wikipedia articles about China's scenic areas, by the area's Chinese name (without
// 风景名胜区). Picked by hand: the links in Wikipedia's own list often lead to the city or county
// around an area. Areas that aren't here have no article of their own in English.
export const ARTICLES = {
  '八达岭—十三陵': 'Badaling', 盘山: 'Mount Pan', 承德避暑山庄外八庙: 'Chengde Mountain Resort', 秦皇岛北戴河: 'Beidaihe, Qinhuangdao',
  野三坡: 'Yesanpo National Park', 苍岩山: 'Mount Cangyan', '西柏坡—天桂山': 'Xibaipo', 娲皇宫: 'Nüwa Palace',
  五台山: 'Mount Wutai', 恒山: 'Mount Heng (Shanxi)', 黄河壶口瀑布: 'Hukou Waterfalls', 北武当山: 'North Wudang',
  千山: 'Qianshan National Park', 鸭绿江: 'Yalu River', '大连海滨—旅顺口': 'Lüshunkou', 本溪水洞: 'Benxi Water Caves', 医巫闾山: 'Yiwulü Mountain',
  '八大部—净月潭': 'Jingyuetan National Forest Park', 防川: 'Fangchuan', 镜泊湖: 'Jingpo Lake', 五大连池: 'Wudalianchi volcanic field',
  太湖: 'Taihu', 南京钟山: 'Purple Mountain (Nanjing)', 蜀冈瘦西湖: 'Slender West Lake',
  杭州西湖: 'West Lake', '富春江—新安江': 'Fuchun River', 雁荡山: 'Yandang Mountains', 普陀山: 'Mount Putuo', '天台山/浙江': 'Tiantai Mountain',
  嵊泗列岛: 'Shengsi Islands', 楠溪江: 'Nanxi River (Zhejiang)', 莫干山: 'Mount Mogan', 双龙: 'Shuanglong Cave', 江郎山: 'Mount Jianglang',
  黄山: 'Huangshan', 九华山: 'Mount Jiuhua', 天柱山: 'Mount Tianzhu', 琅琊山: 'Mount Langya (Anhui)', 齐云山: 'Mount Qiyun', 采石: 'Caishi Rock',
  巢湖: 'Chao Lake', 太极洞: 'Taiji Cave', 花亭湖: 'Huating Lake',
  武夷山: 'Wuyi Mountains', 清源山: 'Mount Qingyuan', '鼓浪屿—万石山': 'Gulangyu', 太姥山: 'Mount Taimu', 海坛: 'Pingtan Island', 湄洲岛: 'Meizhou Island',
  庐山: 'Mount Lu', 井冈山: 'Jinggang Mountains', 三清山: 'Mount Sanqing', 龙虎山: 'Mount Longhu', '梅岭—滕王阁': 'Pavilion of Prince Teng',
  '高岭—瑶里': 'Yaoli, Jiangxi', 武功山: 'Wugong Mountains', '云居山—柘林湖': 'Zhelin Reservoir',
  泰山: 'Mount Tai', 青岛崂山: 'Mount Lao', 千佛山: 'Thousand Buddha Mountain',
  鸡公山: 'Mount Jigong', 洛阳龙门: 'Longmen Grottoes', 嵩山: 'Mount Song', '王屋山—云台山': 'Mount Wangwu', 石人山: 'Mount Yao (Lushan County)', 神农山: 'Shennong Mountain',
  武汉东湖: 'East Lake (Wuhan)', 武当山: 'Wudang Mountains', 长江三峡: 'Three Gorges', 隆中: 'Longzhong', 九宫山: 'Jiugong Mountains', 丹江口水库: 'Danjiangkou Reservoir',
  衡山: 'Mount Heng (Hunan)', 武陵源: 'Wulingyuan', '岳阳楼—洞庭湖': 'Dongting Lake', 韶山: 'Shaoshan', 岳麓山: 'Yuelu Mountain', 崀山: 'Mount Langshan',
  东江湖: 'Dongjiang Lake', '九嶷山—舜帝陵': 'Jiuyi Mountains',
  西樵山: 'Mount Xiqiao', 丹霞山: 'Mount Danxia', 白云山: 'Baiyun Mountain (Guangdong)', 惠州西湖: 'West Lake (Huizhou)', 罗浮山: 'Mount Luofu', 梧桐山: 'Wutong Mountain',
  桂林漓江: 'Li River', 花山: 'Zuojiang Huashan Rock Art',
  金佛山: 'Mount Jinfo', 四面山: 'Simian Mountain', 芙蓉江: 'Furong River', 天坑地缝: 'Xiaozhai Tiankeng',
  峨眉山: 'Mount Emei', '黄龙寺-九寨沟': 'Jiuzhaigou', '青城山—都江堰': 'Mount Qingcheng', 贡嘎山: 'Mount Gongga', 四姑娘山: 'Mount Siguniang',
  '邛海—螺髻山': 'Qiong Lake', 龙门山: 'Longmen Mountains',
  黄果树: 'Huangguoshu Waterfall', 织金洞: 'Zhijin Cave',
  路南石林: 'Stone Forest', 三江并流: 'Three Parallel Rivers', 昆明滇池: 'Dian Lake', 玉龙雪山: 'Jade Dragon Snow Mountain',
  '纳木错—念青唐古拉山': 'Namtso', '唐古拉山—怒江源': 'Tanggula Mountains', '土林—古格': 'Guge',
  华山: 'Mount Hua', '临潼骊山—秦兵马俑': 'Terracotta Army', 黄帝陵: 'Mausoleum of the Yellow Emperor', 麦积山: 'Maijishan Grottoes', 崆峒山: 'Kongtong Mountains',
  '鸣沙山—月牙泉': 'Crescent Lake (Dunhuang)', 青海湖: 'Qinghai Lake', 西夏王陵: 'Western Xia mausoleums', 须弥山石窟: 'Xumishan Grottoes',
  天山天池: 'Heavenly Lake of Tian Shan', 博斯腾湖: 'Bosten Lake', 赛里木湖: 'Sayram Lake',
};

/** Areas whose link in the Chinese list leads to something else (a legend, a bigger river). */
export const NO_CHINESE_ARTICLE = ['龙宫', '花山谜窟—渐江', '桃花源', '光雾山—诺水河'];

/** Areas whose article has a main photo that doesn't show the area (a map, a book, a visit). */
export const NO_PHOTO = ['天姥山', '武汉东湖', '岳阳楼—洞庭湖', '岳麓山', '唐古拉山—怒江源', '大连海滨—旅顺口'];

/** Areas in (or partly in) a UNESCO World Heritage Site → its UNESCO id. */
export const WORLD_HERITAGE = {
  '八达岭—十三陵': 438, 承德避暑山庄外八庙: 703, 五台山: 1279, 南京钟山: 1004, 杭州西湖: 1334, 江郎山: 1335, 黄山: 547, 武夷山: 911, '鼓浪屿—万石山': 1541, 泰宁: 1335,
  庐山: 778, 三清山: 1292, 龙虎山: 1335, 龟峰: 1335, 泰山: 437, 洛阳龙门: 1003, 嵩山: 1305, 武当山: 705, 武陵源: 640, 崀山: 1335, 丹霞山: 1335, 桂林漓江: 1248, 花山: 1508,
  金佛山: 1248, 峨眉山: 779, '黄龙寺-九寨沟': 637, '青城山—都江堰': 1001, 四姑娘山: 1213, 荔波樟江: 1248, 赤水: 1335, 路南石林: 1248, 三江并流: 1083,
  '临潼骊山—秦兵马俑': 441, 麦积山: 1442, 西夏王陵: 1736, 天山天池: 1414,
};

/** Areas in (or partly in) a UNESCO Biosphere Reserve. */
export const BIOSPHERE = ['五大连池', '黄山', '武夷山', '井冈山', '黄龙寺-九寨沟', '荔波樟江', '天山天池'];

/** Better English names than the dataset's, which translates some literally or misspells them. */
export const NAMES = {
  '八达岭—十三陵': 'Badaling – Ming Tombs', 石花洞: 'Shihua Cave', 盘山: 'Mount Pan', 承德避暑山庄外八庙: 'Chengde Mountain Resort', 秦皇岛北戴河: 'Beidaihe',
  '西柏坡—天桂山': 'Xibaipo – Mount Tiangui', 崆山白云洞: 'Kongshan Baiyun Cave', 太行大峡谷: 'Taihang Grand Canyon', 娲皇宫: 'Wahuang Palace', 五台山: 'Mount Wutai', 恒山: 'Mount Heng (Shanxi)',
  黄河壶口瀑布: 'Hukou Waterfall', 千山: 'Qianshan', 鸭绿江: 'Yalu River', '大连海滨—旅顺口': 'Dalian Seaside – Lüshunkou', 凤凰山: 'Fenghuang Mountain', 医巫闾山: 'Mount Yiwulü', 松花湖: 'Songhua Lake',
  '八大部—净月潭': 'Badabu – Jingyuetan', 镜泊湖: 'Jingpo Lake', 太湖: 'Lake Tai', 南京钟山: 'Purple Mountain, Nanjing', 云台山: 'Mount Yuntai (Jiangsu)', 蜀冈瘦西湖: 'Slender West Lake', 镇江三山: 'Three Hills of Zhenjiang',
  杭州西湖: 'West Lake, Hangzhou', '富春江—新安江': "Fuchun River – Xin'an River", '天台山/浙江': 'Mount Tiantai (Zhejiang)', 楠溪江: 'Nanxi River', '浣江—五泄': 'Huan River – Wuxie Waterfalls', '百丈漈—飞云湖': 'Baizhangji – Feiyun Lake',
  '方山—长屿硐天': 'Fangshan – Changyu Caves', 天姥山: 'Mount Tianmu (Xinchang)', 大盘山: 'Mount Dapan', 仙华山: 'Mount Xianhua', 黄山: 'Huangshan (Yellow Mountain)', 采石: 'Caishi Rock', 巢湖: 'Chao Lake', '花山谜窟—渐江': 'Huashan Mysterious Grottoes – Jian River',
  '齐山—平天湖': 'Mount Qi – Pingtian Lake', '鼓浪屿—万石山': 'Gulangyu – Wanshi Mountain', 太姥山: 'Mount Taimu', '桃源洞—鳞隐石林': 'Taoyuan Cave – Linyin Stone Forest', 鸳鸯溪: 'Yuanyang Creek', 福安白云山: "Mount Baiyun (Fu'an)", 灵通山: 'Mount Lingtong', 九龙漈: 'Jiulongji Waterfalls',
  龙虎山: 'Mount Longhu', 仙女湖: 'Xiannü Lake', 三百山: 'Sanbai Mountain', '梅岭—滕王阁': 'Meiling – Pavilion of Prince Teng', '高岭—瑶里': 'Gaoling – Yaoli', '云居山—柘林湖': 'Mount Yunju – Zhelin Lake', 大茅山: 'Mount Damao', 杨岐山: 'Mount Yangqi',
  青岛崂山: 'Mount Lao', 胶东半岛海滨: 'Jiaodong Peninsula Coast', 博山: 'Boshan', 千佛山: 'Thousand Buddha Mountain', 洛阳龙门: 'Longmen', '王屋山—云台山': 'Mount Wangwu – Mount Yuntai', 石人山: 'Mount Yao (Shirenshan)', '桐柏山—淮源': 'Mount Tongbai – Source of the Huai River', 郑州黄河: 'Zhengzhou Yellow River',
  武汉东湖: 'East Lake, Wuhan', 武当山: 'Wudang Mountains', 陆水: 'Lushui Lake', 衡山: 'Mount Heng (Hunan)', '岳阳楼—洞庭湖': 'Yueyang Tower – Dongting Lake', 岳麓山: 'Yuelu Mountain', '紫鹊界梯田—梅山龙宫': 'Ziquejie Terraces – Meishan Dragon Palace', '苏仙岭—万华岩': 'Suxianling – Wanhuayan',
  '万佛山—侗寨': 'Mount Wanfo – Dong Villages', '虎形山—花瑶': 'Huxingshan – Huayao', 炎帝陵: 'Mausoleum of the Yan Emperor', '九嶷山—舜帝陵': 'Mount Jiuyi – Mausoleum of Emperor Shun', '里耶—乌龙山': 'Liye – Mount Wulong', 肇庆星湖: 'Star Lake, Zhaoqing', 惠州西湖: 'West Lake, Huizhou', 罗浮山: 'Mount Luofu',
  桂林漓江: 'Li River, Guilin', 桂平西山: 'Xishan, Guiping', 花山: 'Huashan', 三亚热带海滨: 'Sanya Tropical Coast', 缙云山: 'Mount Jinyun', 长江三峡: 'Three Gorges', 四面山: 'Simian Mountain', 天坑地缝: 'Tiankeng Difeng',
  '黄龙寺-九寨沟': 'Huanglong – Jiuzhaigou', '青城山—都江堰': 'Mount Qingcheng – Dujiangyan', 剑门蜀道: 'Jianmen Pass – Shu Road', 贡嘎山: 'Mount Gongga', 西岭雪山: 'Xiling Snow Mountain', 石海洞乡: 'Xingwen Stone Sea', '邛海—螺髻山': 'Qiong Lake – Mount Luoji', 白龙湖: 'Bailong Lake', '光雾山—诺水河': 'Mount Guangwu – Nuoshui River', '天台山/四川': 'Mount Tiantai (Sichuan)', 龙门山: 'Longmen Mountains', 米仓山大峡谷: 'Micangshan Grand Canyon',
  黄果树: 'Huangguoshu Waterfall', 红枫湖: 'Hongfeng Lake', 龙宫: 'Longgong Caves', 赤水: 'Chishui', 马岭河峡谷: 'Maling River Canyon', '都匀斗篷山—剑江': 'Mount Doupeng – Jian River, Duyun', 九龙洞: 'Jiulong Cave', 黎平侗乡: 'Liping Dong Villages', 紫云格凸河穿洞: 'Getu River, Ziyun', 榕江苗山侗水: 'Rongjiang Miao and Dong Country', 沿河乌江山峡: 'Yanhe Wu River Gorges', 瓮安江界河: "Jiangjie River, Weng'an",
  路南石林: 'Stone Forest', 昆明滇池: 'Dian Lake', 玉龙雪山: 'Jade Dragon Snow Mountain', 腾冲地热火山: 'Tengchong Volcanoes and Hot Springs', '瑞丽江—大盈江': 'Ruili River – Daying River', 阿庐: 'Alu Caves',
  华山: 'Mount Hua', '临潼骊山—秦兵马俑': 'Mount Li – Terracotta Army', 宝鸡天台山: 'Mount Tiantai (Baoji)', 黄帝陵: 'Mausoleum of the Yellow Emperor', 合阳洽川: 'Qiachuan Wetland, Heyang', '鸣沙山—月牙泉': 'Mingsha Mountain – Crescent Lake', 关山莲花台: 'Guanshan Lianhuatai',
  天山天池: 'Tianchi, Tian Shan', 库木塔格沙漠: 'Kumtag Desert', 赛里木湖: 'Sayram Lake', 罗布人村寨: 'Lop Nur People’s Village', 托木尔大峡谷: 'Tomur Grand Canyon', 雅砻河: 'Yarlung River', '纳木错—念青唐古拉山': 'Namtso – Nyenchen Tanglha', '唐古拉山—怒江源': 'Tanggula Mountains – Source of the Nu River', '土林—古格': 'Zanda Clay Forest – Guge', 西夏王陵: 'Western Xia Mausoleums',
};
