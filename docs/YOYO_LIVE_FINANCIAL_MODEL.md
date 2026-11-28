# YOYO LIVE — Financial model review (current configuration)

This document audits current settings. It does not change wallet, gift, withdrawal, or payout behavior.

## Verified current settings

- Coin packages: EGP 50 = 5,000 coins; EGP 100 = 10,000 + 300 bonus; EGP 200 = 20,000 + 1,000 bonus; EGP 500 = 50,000 + 3,500 bonus; EGP 1,000 = 100,000 + 10,000 bonus.
- Gift catalog currently maps 1 coin to 1 gross point.
- Gift settlement credits 70% of gross points to the host and records 30% as platform points.
- Withdrawal: 100,000 points = EGP 500 (EGP 0.005 per point), minimum 100,000 points and multiples thereof.
- Host points can be converted to 80% of their value in coins. Conversion deducts the full source points from earned_points and credits floor(80% of the converted points) to purchased_coins.
- Payment processor fees, taxes, refunds, chargebacks, fraud, operating costs, and payout settlement costs are excluded.

## Correct liability calculation

Let C = package coins including bonus; r = gross points per coin (currently 1); h = host share (0.70); v = EGP per point (0.005).

If all package coins are sent as eligible gifts and the host withdraws all resulting points, the direct payout liability is:

C × r × h × v.

The platform's 30% share is a share of gift points, not 30% of recharge cash revenue.

When a host converts points into coins, the full source points are deducted. The converted coins can generate new host points only when they are later spent on gifts. Those new points are a new, smaller liability; do not count the converted source points as still withdrawable. Each full recycling round produces at most 0.80 × 0.70 = 56% of the prior round's points, before integer rounding. The resulting sequence is a geometric series, but it must be accounted for as successive new gift activity, not by treating converted points as both still withdrawable and newly spent coins.

## Current package direct-payout stress test

| Price | Coins incl. bonus | Direct host payout if all coins are gifted | Remaining before fees/tax/ops |
|---:|---:|---:|---:|
| EGP 50 | 5,000 | EGP 17.50 (35.00%) | EGP 32.50 |
| EGP 100 | 10,300 | EGP 36.05 (36.05%) | EGP 63.95 |
| EGP 200 | 21,000 | EGP 73.50 (36.75%) | EGP 126.50 |
| EGP 500 | 53,500 | EGP 187.25 (37.45%) | EGP 312.75 |
| EGP 1,000 | 110,000 | EGP 385.00 (38.50%) | EGP 615.00 |

## What this means

- Current direct host payout is 35%–38.5% of package revenue if every coin is spent on eligible gifts and all resulting host points are withdrawn.
- The remaining 61.5%–65% is before payment fees, taxes, refunds, chargebacks, fraud, hosting, streaming, moderation, support, app-store billing, and payout costs. It is not net profit.
- Points below the withdrawal threshold remain a deferred liability until they are spent/expire under valid rules or become withdrawable; do not call them profit.
- The 80% point-to-coin conversion is not a cash payout. It deducts the source points and can create later gift activity and later host-point liabilities if those coins are spent.

## Lucky Fortune

Lucky Fortune currently charges 20 coins for a paid attempt and grants cosmetic inventory rewards only. It does not credit coins, points, or withdrawal balances. This still requires legal and store-policy review before public release because paid random-reward mechanics may be regulated and store rules can require prominent odds disclosure.

## Required cost inputs before declaring net profit

- Actual payment provider fee and payout settlement fee per payment method.
- Applicable tax/VAT and accounting treatment.
- Refund/chargeback rate and reserve.
- Fraud/abuse reserve.
- Hosting, streaming, moderation, support, and app-store billing fees.
- Whether promotional/bonus coins have the same gift and withdrawal eligibility as paid coins.

Until these inputs are validated, report gross margin before costs, never guaranteed profit.
