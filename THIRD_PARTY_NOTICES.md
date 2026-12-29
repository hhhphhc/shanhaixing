# 第三方来源与许可

- Microsoft WebView2 SDK 1.0.2903.40。随附 [LICENSE](app/山海行桌面版/LICENSE.txt) 和 [NOTICE](app/山海行桌面版/NOTICE.txt)，仅适用于相应第三方组件。
- 铁路时刻同步源为 [wensimehrp / chinese-railway-gtfs](https://github.com/wensimehrp/chinese-railway-gtfs)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名。同步后转换为本地索引。
- 地铁网络及相关数据库含 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 数据。经整理、筛选与转换的 OSM 衍生数据库按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 共享，包括交通库 local.sqlite 和 metro-data.js 中的对应数据。demo.sqlite 为虚构演示网络。
- 车站距离参考 GeoNames、OSM、Wikidata 及铁路 GTFS 坐标。修改与署名见[距离数据来源](app/旅行助手/距离数据来源.txt)。直线距离不等于步行距离。
- 票价案例来自项目历史查询汇总。铁路 12306 与地图服务按各自的使用条款使用。视频含本项目界面回放和 Windows 合成普通话旁白。
精简站表的**站名与坐标**取自 20261228 版上述铁路 GTFS，排除歧义项并校订示例沿线站点；**三字电报码与城市分组沿用本项目本机旧目录**，非来自上述 GTFS（该数据源仅提供站名与经纬度），其再分发许可仍在核查中，相关权利不作默示授予，如权利人提出异议将从发布包移除。结合距离索引及少量手工分组后共 3288 站、三字码 3288 个互不重复（补入经本机 GTFS 及旧站表比对的武昌 WCN、广州白云 GBA），其中 465 条记录的城市分组与站名不同、覆盖 47 个城市。未附旧版批量铁路目录、每日快照、高德逐步指引或原始联网记录。距离来源文件中的旧目录说明针对原始历史版本。