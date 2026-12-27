#!/usr/bin/env python3
"""Rebuild Shadowrocket rules: mainland-blocked / common overseas domains -> PROXY.

Sources: gfwlist + blackmatrix7 Proxy + ACL4SSR ProxyLite + custom.txt
Outputs: rule/BlockedProxy.list (RULE-SET) and BlockedProxy.conf (full config)
"""
import base64, datetime, pathlib, re, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
SOURCES = {
    "gfwlist": "https://raw.githubusercontent.com/gfwlist/gfwlist/master/gfwlist.txt",
    "blackmatrix7": "https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Shadowrocket/Proxy/Proxy_Domain.list",
    "acl4ssr": "https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/ProxyLite.list",
}

domains, keywords, ips = set(), set(), set()

def add(d):
    d = d.strip().lower().strip(".")
    d = re.sub(r"^https?://", "", d).split("/")[0].split(":")[0].strip("*.")
    if re.fullmatch(r"[a-z0-9_-]+(\.[a-z0-9_-]+)+", d) and not re.fullmatch(r"\d+\.\d+\.\d+\.\d+", d):
        domains.add(d)

def fetch(url):
    import time
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "shadowrocket-rules-build"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8", "ignore")
        except Exception:
            if attempt == 4:
                raise
            time.sleep(5 * (attempt + 1))

# blackmatrix7 Proxy domain list (one suffix per line)
for line in fetch(SOURCES["blackmatrix7"]).splitlines():
    line = line.strip()
    if line and not line.startswith("#"):
        add(line)

# ACL4SSR ProxyLite
for line in fetch(SOURCES["acl4ssr"]).splitlines():
    p = line.strip().split(",")
    if len(p) >= 2:
        if p[0] in ("DOMAIN", "DOMAIN-SUFFIX"):
            add(p[1])
        elif p[0] == "DOMAIN-KEYWORD":
            keywords.add(p[1].lower())
        elif p[0] in ("IP-CIDR", "IP-CIDR6"):
            ips.add((p[0], p[1]))

# gfwlist (base64 AutoProxy)
gfw = base64.b64decode(fetch(SOURCES["gfwlist"])).decode("utf-8", "ignore")
for line in gfw.splitlines():
    line = line.strip()
    if not line or line.startswith(("!", "[", "#", "@@")):
        continue
    if line.startswith("||"):
        add(line[2:].split("/")[0])
    elif line.startswith("|"):
        add(line[1:])
    elif line.startswith("/"):
        continue
    elif "." in line and " " not in line:
        add(line.split("/")[0].lstrip("."))

# manual supplement
for line in (ROOT / "custom.txt").read_text().splitlines():
    line = line.strip()
    if line and not line.startswith("#"):
        add(line)

# drop .cn: domestic sites should not hairpin through the proxy
domains = {d for d in domains if not d.endswith(".cn")}

# drop domains already covered by a parent suffix in the set
keep = []
for d in sorted(domains):
    parts = d.split(".")
    if any(".".join(parts[i:]) in domains for i in range(1, len(parts) - 1)):
        continue
    keep.append(d)

kw = sorted(k for k in keywords if len(k) >= 5)
today = datetime.date.today().isoformat()

header = [
    "# NAME: BlockedProxy",
    "# 大陆被封/常用境外服务域名 -> 代理 (Shadowrocket/Surge/Loon RULE-SET)",
    f"# UPDATED: {today}",
    f"# DOMAIN-SUFFIX: {len(keep)}",
    f"# DOMAIN-KEYWORD: {len(kw)}",
    f"# IP-CIDR/IP-CIDR6: {len(ips)}",
    "# SOURCES: gfwlist + blackmatrix7 Proxy + ACL4SSR ProxyLite + custom.txt",
    "# USAGE: RULE-SET,<this-file-url>,<your-proxy-policy>  # put before GEOIP,CN / FINAL direct rules",
    "",
]
rules = [f"DOMAIN-KEYWORD,{k}" for k in kw]
rules += [f"DOMAIN-SUFFIX,{d}" for d in keep]
rules += [f"{t},{v}" for t, v in sorted(ips)]

(ROOT / "rule").mkdir(exist_ok=True)
(ROOT / "rule" / "BlockedProxy.list").write_text("\n".join(header + rules) + "\n")

conf = [
    "# BlockedProxy for Shadowrocket - blocked domains via PROXY, rest DIRECT",
    f"# Generated {today} by build.py; do not edit by hand, edit custom.txt instead",
    "[General]",
    "bypass-system = true",
    "skip-proxy = 192.168.0.0/16, 10.0.0.0/8, 172.16.0.0/12, localhost, *.local",
    "dns-server = system",
    "",
    "[Rule]",
] + [r + ",PROXY" for r in rules] + ["GEOIP,CN,DIRECT", "FINAL,DIRECT", ""]
(ROOT / "BlockedProxy.conf").write_text("\n".join(conf))

print(f"domains={len(keep)} keywords={len(kw)} ips={len(ips)}")

# ---- AdBlock ruleset (REJECT): splash ads / ad SDKs ----
AD_SOURCES = {
    "acl4ssr_banad": "https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/BanAD.list",
    "acl4ssr_banprogramad": "https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/BanProgramAD.list",
    "blackmatrix7_advertising": "https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Shadowrocket/Advertising/Advertising.list",
}
ad_rules = set()
for url in AD_SOURCES.values():
    for line in fetch(url).splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        p = line.split(",")
        if len(p) >= 2 and p[0] in ("DOMAIN", "DOMAIN-SUFFIX", "DOMAIN-KEYWORD"):
            ad_rules.add(f"{p[0]},{p[1].lower()}")
for line in (ROOT / "custom-ads.txt").read_text().splitlines():
    line = line.strip()
    if line and not line.startswith("#"):
        ad_rules.add(line)
# drop suffixes already covered by a parent suffix in the set
ad_suffixes = {r.split(",", 1)[1] for r in ad_rules if r.startswith("DOMAIN-SUFFIX,")}
ad_keep = []
for r in sorted(ad_rules):
    if r.startswith("DOMAIN-SUFFIX,"):
        d = r.split(",", 1)[1]
        parts = d.split(".")
        if any(".".join(parts[i:]) in ad_suffixes for i in range(1, len(parts) - 1)):
            continue
    ad_keep.append(r)
ad_header = [
    "# NAME: AdBlock",
    "# App 启动广告/广告 SDK（穿山甲、广点通、Google Ads 等）-> REJECT",
    f"# UPDATED: {today}",
    f"# TOTAL: {len(ad_keep)}",
    "# SOURCES: ACL4SSR BanAD + BanProgramAD + blackmatrix7 Advertising + custom-ads.txt",
    "# USAGE: RULE-SET,<this-file-url>,REJECT  # put near the top, before proxy/direct rules",
    "# NOTE: some apps may misbehave if their ad/analytics domains are blocked; report the app to whitelist it",
    "",
]
(ROOT / "rule" / "AdBlock.list").write_text("\n".join(ad_header + ad_keep) + "\n")
print(f"ad_rules={len(ad_keep)}")
