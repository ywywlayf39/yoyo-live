# YOYO LIVE — Financial model review (current configuration)

This document audits current settings. It does not change wallet, gift, withdrawal, or payout behavior.

## Verified current settings

- Coin packages: EGP 50 = 5,000 coins; EGP 100 = 10,000 + 300 bonus; EGP 200 = 20,000 + 1,000 bonus; EGP 500 = 50,000 + 3,500 bonus; EGP 1,000 = 100,000 + 10,000 bonus.
- Gift catalog currently maps 1 coin to 1 gross point.
- Gift settlement credits 70% of gross points to the host and records 30% as platform points.
- Withdrawal: 100,000 points = EGP 500 (EGP 0.005 per point), minimum 100,000 points and multiples thereof.
- Host points can be converted to 80% of their value in coins. Those coins can be spent on gifts, creating new host points.
- Payment processor fees, taxes, refunds, chargebacks, fraud, operating costs, and payout friction are excluded.

## Model

Let C = package coins including bonus; r = gross points per coin (currently 1); h = host share (0.70); v = EGP per point (0.005); q = points converted into coins (0.80).

Direct host cash liability if all package coins are gifted: C × r × h × v.

If all eligible host points are converted to coins, all converted coins are gifted again, and this repeats indefinitely, the geometric recycling factor is 1 / (1 - q × h) = 1 / (1 - 0.80 × 0.70) = 2.272727.

The modeled upper-bound host payout obligation is C × r × h × v / (1 - q × h). This is a stress scenario, not a prediction. It assumes every coin is spent on eligible gifts and every resulting host converts and re-spends the maximum. It excludes all real-world costs.

## Current package stress test

| Price | Coins incl. bonus | Direct host payout | Recycled payout stress | Remaining before fees/tax/ops |
|---:|---:|---:|---:|---:|
| EGP 50 | 5,000 | EGP 17.50 (35.00%) | EGP 39.77 (79.55%) | EGP 10.23 |
| EGP 100 | 10,300 | EGP 36.05 (36.05%) | EGP 81.93 (81.93%) | EGP 18.07 |
| EGP 200 | 21,000 | EGP 73.50 (36.75%) | EGP 166.93 (83.47%) | EGP 33.07 |
| EGP 500 | 53,500 | EGP 187.25 (37.45%) | EGP 425.57 (85.11%) | EGP 74.43 |
| EGP 1,000 | 110,000 | EGP 385.00 (38.50%) | EGP 875.00 (87.50%) | EGP 125.00 |

## What this means

- Current direct host payout is not 25% of recharge revenue. It is 35%–38.5% depending on package bonuses.
- Under the full recycling stress scenario, modeled host payout liability rises to 79.55%–87.50% before payment fees, taxes, refunds, chargebacks, fraud, and operating costs.
- The statement that cash never leaves the platform is incorrect: points can become withdrawable EGP, directly or after coin recycling.
- Lucky Fortune currently charges 20 coins for a paid attempt and grants cosmetic inventory rewards only. It does not credit coins, points, or withdrawal balances.

## Illustrative 25% lifetime payout cap — NOT APPLIED

If total host payout liability, including unlimited 80%-conversion / 70%-host-share recycling, must not exceed 25% of package revenue, gross points per coin must be capped. Using the largest bonus package (EGP 1,000 for 110,000 coins), the mathematical ceiling is approximately 0.285714 gross points per coin. A 2/7 ratio is the approximate ceiling for all current packages.

This ratio is not applied. Implementing it requires an integer-point mapping for small gifts, updating every gift-settlement path consistently, reconciling existing wallet balances and pending withdrawals, and explicit approval. Do not change existing balances or financial functions based on this document alone.

## Required cost inputs before declaring net profit

- Actual payment provider fee and payout settlement fee per payment method.
- Applicable tax/VAT and accounting treatment.
- Refund/chargeback rate and reserve.
- Fraud/abuse reserve.
- Hosting, streaming, moderation, support, and app-store billing fees.
- Whether promotional/bonus coins have the same gift and withdrawal eligibility as paid coins.

Until these inputs are validated, report gross margin before costs, never guaranteed profit.