# Finance

Wallets, payroll, FX, and payment gateways (FRD F-AD-13 to F-AD-16). The portal
only shows settled NGN amounts and never handles card data. Back to
[index](index.md).

## Slice 7: Finance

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

### 26. Payroll review & disbursement · needs a decision · GA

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
