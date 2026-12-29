/*
 * 读不舍手 (com.valo.reader) 会员解锁脚本 v2
 * 适用接口：Shadowrocket（小火箭）/ Surge 的 http-response 脚本
 * 匹配接口：/v1/subscribers/<app_user_id> 与 /v1/receipts
 *
 * v2 修复点：
 *  1) RevenueCat 的 subscriber.entitlements 是以「权益标识 (entitlement identifier)」为 key 的，
 *     旧版直接拿产品 ID 当 key；如果 App 读取的是别的标识（如 vip / vip2 / pro），
 *     改写后的响应里根本没有它要的 key，会员就不会生效。
 *     这里保留原响应的 key，并把常见候选标识一并置为有效。
 *  2) 订阅表同时补齐 vip1/vip2 的年付与月付产品 ID，覆盖 App 按产品 ID 判断的情况。
 *  3) 不再丢弃原响应里的字段，只在原 subscriber 上合并覆盖。
 *  4) 输出 console.log，便于在 Shadowrocket 日志里确认脚本是否命中。
 */
(function () {
  var PRIMARY_PRODUCT = "com.valo.reader.vip2.year"; // 白银年
  var EXPIRES = "2099-09-30T11:04:03Z";
  var PURCHASE = "2024-03-10T10:04:03Z";
  var ORIGINAL_PURCHASE = "2024-01-07T02:27:16Z";

  var PRODUCT_IDS = [
    "com.valo.reader.vip2.year",
    "com.valo.reader.vip2.month",
    "com.valo.reader.vip1.year",
    "com.valo.reader.vip1.month"
  ];

  // entitlement 标识候选：App 只读自己那一个 key，多余的 key 不影响
  var ENTITLEMENT_KEYS = [
    PRIMARY_PRODUCT,
    "com.valo.reader.vip2",
    "com.valo.reader.vip",
    "vip2",
    "vip",
    "VIP",
    "VIP2",
    "svip",
    "pro",
    "premium",
    "silver"
  ];

  function isoNow() {
    try {
      return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    } catch (e) {
      return "2026-01-01T00:00:00Z";
    }
  }

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  var orig = {};
  try {
    var raw = $response && $response.body;
    if (typeof raw !== "string") raw = raw ? String(raw) : "";
    if (raw) orig = JSON.parse(raw) || {};
  } catch (e) {
    orig = {};
  }

  try {
    console.log("[ReaderVip] hit " + (($request && $request.url) || "") +
      " | origEntKeys=" + Object.keys((orig && orig.subscriber && orig.subscriber.entitlements) || {}).join(","));
  } catch (e) {}

  var osub = (orig && orig.subscriber) || {};
  var sub = {};
  for (var k in osub) {
    if (Object.prototype.hasOwnProperty.call(osub, k)) sub[k] = osub[k];
  }

  sub.subscriptions = {};
  var os = osub.subscriptions || {};
  for (var s in os) {
    if (Object.prototype.hasOwnProperty.call(os, s)) sub.subscriptions[s] = os[s];
  }

  sub.first_seen = sub.first_seen || ORIGINAL_PURCHASE;
  sub.last_seen = isoNow();
  sub.management_url = sub.management_url || "https://apps.apple.com/account/subscriptions";
  sub.original_app_user_id = sub.original_app_user_id || "$RCAnonymousID:cb1253c7edc045bb80d88cc8b45b37ec";
  sub.original_application_version = sub.original_application_version || "3.3.0";
  sub.original_purchase_date = ORIGINAL_PURCHASE;
  sub.other_purchases = sub.other_purchases || {};
  sub.non_subscriptions = sub.non_subscriptions || {};

  // ---- 订阅表：补齐候选产品 ----
  var subVal = {
    original_purchase_date: ORIGINAL_PURCHASE,
    expires_date: EXPIRES,
    is_sandbox: true,
    refunded_at: null,
    store_transaction_id: "2000000544649818",
    unsubscribe_detected_at: null,
    grace_period_expires_date: null,
    period_type: "normal",
    purchase_date: PURCHASE,
    billing_issues_detected_at: null,
    ownership_type: "PURCHASED",
    store: "app_store",
    auto_resume_date: null
  };
  for (var i = 0; i < PRODUCT_IDS.length; i++) {
    sub.subscriptions[PRODUCT_IDS[i]] = clone(subVal);
  }

  // ---- 权益表：保留原 key 并全部激活，再补齐候选标识 ----
  var origEnt = osub.entitlements || {};
  var entVal = {
    grace_period_expires_date: null,
    purchase_date: PURCHASE,
    product_identifier: PRIMARY_PRODUCT,
    expires_date: EXPIRES
  };
  sub.entitlements = {};
  for (var e in origEnt) {
    if (Object.prototype.hasOwnProperty.call(origEnt, e)) sub.entitlements[e] = clone(entVal);
  }
  for (var j = 0; j < ENTITLEMENT_KEYS.length; j++) {
    sub.entitlements[ENTITLEMENT_KEYS[j]] = clone(entVal);
  }

  var out = {
    request_date: (orig && orig.request_date) || isoNow(),
    request_date_ms: (orig && orig.request_date_ms) || Date.now(),
    subscriber: sub
  };

  try {
    console.log("[ReaderVip] rewritten | entKeys=" + Object.keys(sub.entitlements).join(",") +
      " | subKeys=" + Object.keys(sub.subscriptions).join(","));
  } catch (e2) {}

  $done({
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(out)
  });
})();
