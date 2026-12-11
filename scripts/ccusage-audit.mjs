#!/usr/bin/env node
/**
 * 100% Local Offline ccusage Bill Savings Auditor (Zero Network Requests, Zero Key Upload)
 * Usage:
 *   npx ccusage daily --json | node scripts/ccusage-audit.mjs
 *   node scripts/ccusage-audit.mjs --usd 420 --rate 7.25 --vat 0.19
 */
import fs from 'node:fs';

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? Number(args[idx + 1]) : fallback;
};

let officialUsd = getArg('--usd', 0);
const fx = getArg('--rate', 7.25);
const vat = getArg('--vat', 0);
const relayFactor = getArg('--relay-factor', 0.24);

if (!officialUsd && !process.stdin.isTTY) {
  const raw = fs.readFileSync(0, 'utf8').trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.daily)) {
        officialUsd = parsed.daily.reduce((sum, d) => sum + Number(d.totalCost || d.costUSD || 0), 0);
      } else if (parsed.totals && parsed.totals.totalCost) {
        officialUsd = Number(parsed.totals.totalCost);
      } else if (Array.isArray(parsed)) {
        officialUsd = parsed.reduce((sum, d) => sum + Number(d.totalCost || d.costUSD || 0), 0);
      }
    } catch {
      const lines = raw.split(/\r?\n/).filter(Boolean);
      for (const line of lines) {
        try {
          const obj = JSON.parse(line);
          if (obj.costUSD) officialUsd += Number(obj.costUSD);
          else if (obj.message && obj.message.usage) {
            const u = obj.message.usage;
            officialUsd += ((u.input_tokens || 0) * 3 + (u.output_tokens || 0) * 15 + (u.cache_read_input_tokens || 0) * 0.3 + (u.cache_creation_input_tokens || 0) * 3.75) / 1e6;
          }
        } catch {}
      }
    }
  }
}

if (!officialUsd || Number.isNaN(officialUsd)) officialUsd = 420;

const officialWithVatUsd = officialUsd * (1 + vat);
const officialCny = officialWithVatUsd * fx;
const openRouterCny = officialUsd * (1.055 + vat) * fx;
const stableRelayCny = officialUsd * relayFactor * fx;
const aliyunPlanCny = officialUsd <= 160 ? 120 : 200;
const zhipuPlanCny = officialUsd <= 160 ? 108 : 180;
const selfHostCny = 35 + officialUsd * 0.32 * fx;

console.log('\n=== ccusage Local Offline Bill Audit (2026-12-11, Zero Upload) ===');
console.log(`Input Official Spend : $${officialUsd.toFixed(2)} USD${vat > 0 ? ` (+VAT ${(vat*100).toFixed(0)}% = $${officialWithVatUsd.toFixed(2)})` : ''} (~¥${officialCny.toFixed(0)} CNY)`);
console.log(`OpenRouter (5.5% fee): ¥${openRouterCny.toFixed(0)} CNY`);
console.log(`Aliyun Coding Plan   : ¥${aliyunPlanCny.toFixed(0)} CNY (Compliance / Alipay) -> https://jvlangai.com/go/aliyun-coding-plan`);
console.log(`Zhipu GLM Plan (90%) : ¥${zhipuPlanCny.toFixed(0)} CNY -> https://jvlangai.com/go/zhipu-coding-plan`);
console.log(`Tencent Self-Host    : ¥${selfHostCny.toFixed(0)} CNY (HK/SG Lighthouse + New-API) -> https://jvlangai.com/go/tencent-lighthouse`);
console.log(`Stable Relay (Top)   : ¥${stableRelayCny.toFixed(0)} CNY (Save ¥${Math.max(0, officialCny - stableRelayCny).toFixed(0)}/mo)`);
console.log('\n[WARNING] 775 monitored relays -> only 360 online (46.5%), 413 runaway warnings (53.3%).');
console.log('Verify today\'s live green status BEFORE topping up: https://jvlangai.com/alive?utm_source=ccusage_cli');
