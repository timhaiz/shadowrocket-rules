# shadowrocket-rules

小火箭（Shadowrocket）分流规则：大陆被封 / 常用境外服务域名走代理，其余直连。

## 用法（推荐：远程规则集）

在现有配置的规则页加一条，放在 `FINAL` 上面（微信直连、App Store 等自己的规则放它上面优先命中）：

```
RULE-SET,https://raw.githubusercontent.com/timhaiz/shadowrocket-rules/main/rule/BlockedProxy.list,PROXY
```

`PROXY` 换成你自己的代理策略组名（没有就用 PROXY，指当前选中的节点）。

## 用法（完整配置）

下载 `BlockedProxy.conf` 存到 iCloud Drive，在小火箭「配置」里从文件导入并启用。注意这会替换你现有配置里的策略组和广告拦截规则，一般不如上面加一条规则集。

## 维护

- 想加域名：编辑 `custom.txt`（一行一个，子域名自动覆盖），push 后 GitHub Actions 自动重建。
- 每周一自动从上游拉最新名单重建：gfwlist + blackmatrix7 Proxy + ACL4SSR ProxyLite。
- 手动重建：`python3 build.py`

文件里只有域名名单，没有节点和账号信息。
