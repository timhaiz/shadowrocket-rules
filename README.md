# shadowrocket-rules

小火箭（Shadowrocket）分流规则：大陆被封 / 常用境外服务域名走代理，其余直连。

## 用法（推荐：远程规则集）

在现有配置的规则页加一条，放在 `FINAL` 上面（微信直连、App Store 等自己的规则放它上面优先命中）：

```
RULE-SET,https://raw.githubusercontent.com/timhaiz/shadowrocket-rules/main/rule/BlockedProxy.list,PROXY
```

`PROXY` 换成你自己的代理策略组名（没有就用 PROXY，指当前选中的节点）。

## 去广告（启动广告 / 广告 SDK）

```
RULE-SET,https://raw.githubusercontent.com/timhaiz/shadowrocket-rules/main/rule/AdBlock.list,REJECT
```

放在规则最前面（代理/直连规则之前）。覆盖穿山甲、广点通/优量汇、Google Ads、百度移动广告、阿里妈妈等。个别 App 若因广告域名被拦出现异常，把 App 名报给维护者加白名单。


## App 解锁（模块）

### 读不舍手 VIP

在「配置 → 模块 → 右上角 ＋」添加下面的模块地址，并打开该模块开关：

```
https://raw.githubusercontent.com/timhaiz/shadowrocket-rules/main/ReaderVip2.sgmodule
```

需开启 MITM 并安装、信任 Shadowrocket 证书（设置 → 通用 → 关于本机 → 证书信任设置）。模块会把读不舍手的 RevenueCat 订阅查询响应改写为有效会员（`com.valo.reader.vip2.year`，到期 2099-09-30），不改动其他接口；脚本在 `scripts/dbss-vip-v3.js`。开启小火箭连接后重新打开读不舍手即可。

## 用法（完整配置）

下载 `BlockedProxy.conf` 存到 iCloud Drive，在小火箭「配置」里从文件导入并启用。注意这会替换你现有配置里的策略组和广告拦截规则，一般不如上面加一条规则集。

## 维护

- 想加域名：编辑 `custom.txt`（广告规则改 `custom-ads.txt`）（一行一个，子域名自动覆盖），每周一自动重建时带上；急用喊维护者手动重建。
- 每周一自动从上游拉最新名单重建并推送：gfwlist + blackmatrix7 Proxy + ACL4SSR ProxyLite。
- 手动重建：`python3 build.py`

文件里只有域名名单，没有节点和账号信息。
