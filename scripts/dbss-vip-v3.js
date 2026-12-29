/*
 * 读不舍手 (com.valo.reader) 会员解锁脚本
 * 适用接口：Shadowrocket（小火箭）/ Surge 的 http-response 脚本
 * 匹配接口：/v1/subscribers/<app_user_id> 与 /v1/receipts
 * 效果：把 RevenueCat 的订阅状态改写为有效会员
 *       entitlement: com.valo.reader.vip2.year  到期: 2099-09-30
 * 配合 ReaderVip2.sgmodule 使用（模块里已配置匹配规则与 MITM 域名）。
 */
(function () {
  try { console.log("[ReaderVip] hit " + (($request && $request.url) || "")); } catch (e) {}
  var ENT = "com.valo.reader.vip2.year";
  var EXPIRES = "2099-09-30T11:04:03Z";
  var PURCHASE = "2024-03-10T10:04:03Z";
  var ORIGINAL_PURCHASE = "2024-01-07T02:27:16Z";

  function isoNow() {
    try {
      return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    } catch (e) {
      return "2026-01-01T00:00:00Z";
    }
  }

  var orig = {};
  try {
    var raw = $response && $response.body;
    if (typeof raw !== "string") {
      raw = raw ? String(raw) : "";
    }
    if (raw) orig = JSON.parse(raw);
  } catch (e) {
    orig = {};
  }
  var sub = (orig && orig.subscriber) || {};

  var out = {
    request_date: isoNow(),
    request_date_ms: Date.now(),
    subscriber: {
      first_seen: sub.first_seen || ORIGINAL_PURCHASE,
      management_url: sub.management_url || "https://apps.apple.com/account/subscriptions",
      original_app_user_id: sub.original_app_user_id || "$RCAnonymousID:cb1253c7edc045bb80d88cc8b45b37ec",
      original_application_version: sub.original_application_version || "3.3.0",
      original_purchase_date: ORIGINAL_PURCHASE,
      other_purchases: sub.other_purchases || {},
      non_subscriptions: sub.non_subscriptions || {},
      subscriptions: {},
      entitlements: {},
      last_seen: isoNow()
    }
  };

  out.subscriber.subscriptions[ENT] = {
    original_purchase_date: ORIGINAL_PURCHASE,
    expires_date: EXPIRES,
    is_sandbox: false,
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

  out.subscriber.entitlements[ENT] = {
    grace_period_expires_date: null,
    purchase_date: PURCHASE,
    product_identifier: ENT,
    expires_date: EXPIRES
  };

  $done({
    status: 200,
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(out)
  });
})();
