# Finance

Wallets, payroll, FX, and payment gateways (FRD F-AD-13 to F-AD-16). The portal
only shows settled NGN amounts and never handles card data. Back to
[index](index.md).

## Slice 7: Finance

### 41. Tenant finance · in-progress · GA · from spec 0010

An organisation's own finance: what carers earned, paying them, collecting from
patients, invoices, pay bands, deductions and reports. The API never moves
money; finance sends it at the bank and records the result here. Replaces 26.
**Done when:** the seven pages read and save through the API; a payout and a
collection can be taken from run to recorded result; a disputed visit can be
released or rejected; a lost answer never leads to a second run or invoice by
accident; drafts can be edited, sent or deleted; reports export; view only
admins see no controls.

- [x] Design it (spec): `/architect finance module`
- Spec: [0010](../specs/0010-finance-module-ui/index.md) · code in
  `features/finance/` and `app/(admin)/finance/` (connected, live API pass still
  to do)
- [ ] Build it: `/develop tenant finance`
    - [x] Earnings settlement: list, visit record, disputes and recalculation
          (AC-1 to AC-12)
    - [x] Payouts: run, record the result, and the lost answer block (AC-13 to
          AC-16)
    - [x] Direct debit: mandates and collections (AC-16 to AC-21)
    - [x] Invoices, pay bands and deductions, with the clash check (AC-22 to
          AC-26)
    - [x] Financial reports (AC-27)
    - [ ] Live API pass on test records, needed before release (AC-1 to AC-27)
- [ ] Verify it: `/check verify tenant finance`
- [x] Test it: `/test tenant finance`
- [x] Review it (fresh model): `/check review tenant finance`
- [x] Document it: `/document tenant finance`

### 25. Financial overview & wallets · needs a decision · GA

Platform level money at a glance, each patient's wallet, and the manual actions
finance needs. **Done when:** the overview shows platform float, inbound
payments, payroll disbursed, and gateway volumes; a patient wallet shows balance
and history with a running balance; manual credit takes 1 to 1,000,000 NGN with
a 20 char reason, and an adjustment that goes below zero asks for the negative
balance confirmation; the inbound payments ledger flags Failed or Pending over
30 minutes in amber; a refund can start from a failed payment; statements
export; NGN amounts format the same way everywhere.

- [ ] Design it (spec): `/architect financial overview & wallets`

### 26. Payroll review & disbursement · dropped · GA

_Replaced by 41 (spec 0010). Kept for history._

Review each pay period's payroll, then disburse it with an explicit
confirmation. **Done when:** the summary shows each carer's visits, hours, rate,
gross, deductions, and net; an Ineligible Visits section shows reasons; carers
with no pay rate or a frozen account show a warning and are held back; Confirm
and Disburse stays disabled until the review is confirmed and prompts with the
total and carer count; each carer shows Pending, Processing, Paid, or Failed,
and one failure does not stop the rest; the summary exports as PDF or CSV.

- [ ] Design it (spec): `/architect payroll review & disbursement`

### 27. FX rates & margins

Watch the FX feed and set a margin per currency. **Done when:** USD, GBP, and
EUR each show the mid market rate (read only, 4 decimals) and last updated time;
margin accepts 0 to 5% and shows "Margin cannot exceed 5%." above that; the
refresh interval accepts 30 to 300 seconds; a feed down banner shows the FRD
message; rate history filters by date range.

- [ ] `/develop FX rates & margins`

### 28. Payment gateway management · needs a decision · GA

Health and control of Stripe, Paystack, and Flutterwave. Builds on 17 for live
status. **Done when:** a health panel shows status, latency, and 30 day uptime
per gateway and updates every 30 seconds; Maintenance Mode needs a 10 char
reason; all gateways down shows a prominent alert; transactions pending over 30
minutes are flagged amber in the log; webhook URLs must be HTTPS; API keys show
only the last 4 characters and only Super Admin can rotate them, with a
validation step before a new key goes live.

- [ ] Design it (spec): `/architect payment gateway management`
