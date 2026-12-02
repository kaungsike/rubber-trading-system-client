# Myanmar glossary

One spelling per term across the app (`messages/my.json`, the help guide, and the
API's voucher and CSV-header translations). Rules used to choose:

- Prefer the term the app's screens (sidebar, buttons, table headings) already use
  over the term the help guide introduced.
- For **voucher**, use ဘောင်ချာ everywhere because the sale and purchase vouchers
  (PDF and print pages, the `voucher` namespace) already use ဘောင်ချာ consistently.

| English term | Myanmar term used in the app | Notes |
| --- | --- | --- |
| purchase | ဝယ်ယူမှု | Sidebar "ဝယ်ယူမှုများ". The verb ဝယ်ယူ ("buy") is kept for verbs. |
| sale | ရောင်းချမှု | Sidebar "ရောင်းချမှုများ". |
| seller | ရောင်းချသူ | Sidebar and sellers page. Replaced ရောင်းသူ in dashboard/reports/help. |
| buyer | ဝယ်ယူသူ | Sidebar and buyers page. Replaced ဝယ်သူ in dashboard/reports/help. |
| company | ကုမ္ပဏီ | Single spelling (buyers page, voucher). |
| voucher | ဘောင်ချာ | PDF/print `voucher` namespace uses ဘောင်ချာ consistently. Replaced ဘောက်ချာ. |
| stock | ကုန်လက်ကျန် | Sidebar and stock page title. Replaced help's လက်ကျန်ပစ္စည်း. |
| lot | လော့ | Stock lots table heading. Replaced အသုတ် in sales/reports/voucher. |
| weight | အလေးချိန် | Single spelling. |
| weight out | ထွက်ရှိအလေးချိန် | Voucher and sales headings. Replaced စတော့မှ ထုတ်သည့်အလေးချိန်, ထုတ်ယူသည့် အလေးချိန်, ထွက်နှင့်. |
| weight sold | ရောင်းချအလေးချိန် | Voucher and sales headings. Replaced ရောင်းရသည့်အလေးချိန်, ရောင်းချသည့် အလေးချိန်, ရောင်းချနှင့်. |
| shrinkage | ကျုံ့ဆုတ်မှု | Voucher and sales headings. Replaced အလေးချိန်လျော့မှု, ဆင်းသက်မှု, and the shrinkage-column ဆုံးရှုံးမှု. The word ဆုံးရှုံးမှု meaning "loss" is kept. |
| price per lb | တစ်ပေါင်လျှင် စျေး | Prices, purchases, voucher. |
| gross profit | စုစုပေါင်းအမြတ် | Replaced reports' အမြတ်စုစုပေါင်း and sales' "စုစုပေါင်း အမြတ်". |
| net profit | အသားတင်အမြတ် | Replaced sales' "အသားတင် အမြတ်". |
| revenue | ဝင်ငွေ | Single spelling. |
| cost of goods sold | ကုန်ပစ္စည်းကုန်ကျစရိတ် (COGS) | Reports. The token COGS stays in Latin. |
| expense | ကုန်ကျစရိတ် | Replaced nav/help's အသုံးစရိတ်. |
| payment | ငွေပေးချေမှု | Single spelling. |
| paid | ပေးပြီး | Paid status. Replaced ပေးငွေ. |
| unpaid | မပေးရသေး | Single spelling. |
| partial | တစ်စိတ်တစ်ပိုင်း | Single spelling. |
| balance | ကျန်ငွေ | Money balance. Replaced reports' လက်ကျန်. The word လက်ကျန် meaning "remaining" (stock) is kept. |
| report | အစီရင်ခံစာ | Single spelling. |
| dashboard | ဒက်ရှ်ဘုတ် | Single spelling. |
| settings | ဆက်တင်များ | Single spelling. |
| backup | အရန်သိမ်းဆည်းမှု | Help guide only. |
| staff | ဝန်ထမ်း | Single spelling. |
| owner | ပိုင်ရှင် | Single spelling. |
| accountant | စာရင်းကိုင် | Single spelling. |
| rubber type | ရာဘာအမျိုးအစား | Replaced reports' ရော်ဘာအမျိုးအစား. |
| daily price | နေ့စဉ်စျေးနှုန်း | Dashboard's "ယနေ့ဈေးနှုန်း" means "today's price" and is kept. |

## API translations that need the same terms

These are in `rubber-trading-system-api/lang/my/messages.php` (not modified here):

- Voucher keys: `voucher.purchase_title`, `voucher.voucher_no`, `voucher.sale_title`
  (ဘောက်ချာ → ဘောင်ချာ); `voucher.weight_out` (ထုတ်သည့်အလေးချိန် → ထွက်ရှိအလေးချိန်);
  `voucher.weight_sold` (ရောင်းသည့်အလေးချိန် → ရောင်းချအလေးချိန်);
  `voucher.shrinkage` (လျော့နည်းမှု → ကျုံ့ဆုတ်မှု);
  `voucher.total_weight_out`, `voucher.total_weight_sold`, `voucher.total_shrinkage`;
  `voucher.balance` (လက်ကျန် → ကျန်ငွေ);
  `voucher.price` (တစ်ပေါင်လျှင် ဈေး → တစ်ပေါင်လျှင် စျေး).
- CSV header keys (`reports.figures`): `voucher_count`, `voucher_no`,
  `purchase_voucher` (ဘောက်ချာ → ဘောင်ချာ); `cogs` (ကုန်ကျစရိတ် → ကုန်ပစ္စည်းကုန်ကျစရိတ် (COGS));
  `expenses` (အသုံးစရိတ်များ → ကုန်ကျစရိတ်များ);
  `shrinkage_lb`, `shrinkage_value` (လျော့နည်းမှု → ကျုံ့ဆုတ်မှု);
  `weight_out_lb` (ထုတ်အလေးချိန် → ထွက်ရှိအလေးချိန်);
  `weight_sold_lb` (ရောင်းအလေးချိန် → ရောင်းချအလေးချိန်);
  `balance` (လက်ကျန် → ကျန်ငွေ);
  `price_per_lb` (တစ်ပေါင်ဈေး → တစ်ပေါင်လျှင် စျေး).