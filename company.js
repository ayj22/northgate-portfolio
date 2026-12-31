// The invented company behind every page: Northgate Shoes. Its size is close to a real shoe chain; no figure belongs to a real company.
"use strict";
const CO = { name: "Northgate Shoes", stores: 1100, sales: 2.4e9, online: 0.25, margin: 0.46, customers: 14e6, quiet: 1.8e6, orders: 66000, visits: 680000, basket: 100, pairs: 557000 };
const DAY = 720, OPEN = 9 * 60;                  // a trading day in simulated minutes, from 9 in the morning
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
// part of all pairs sold, price, waterproof, part of online pairs that come back
const CATALOG = [
  { name: "Everyday Sneaker", part: 0.30, price: 70, water: false, back: 0.17 }, { name: "Running Shoe", part: 0.22, price: 110, water: false, back: 0.19 },
  { name: "Kids' School Shoe", part: 0.18, price: 50, water: false, back: 0.14 }, { name: "Leather Loafer", part: 0.12, price: 95, water: false, back: 0.27 },
  { name: "Hiking Boot", part: 0.10, price: 140, water: true, back: 0.18 }, { name: "Rain Boot", part: 0.08, price: 65, water: true, back: 0.12 },
];
const REGIONS = ["Northeast", "South", "Midwest", "West"], STORES = { Northeast: 240, South: 380, Midwest: 260, West: 220 };
const CHANNELS = ["stores", "online"];
const TOPICS = {
  fit: ["Product", ["runs small", "too tight across the toes", "had to go up a size", "size chart is wrong"]],
  delivery: ["Shipping", ["arrived late", "tracking never updated", "the box never showed up", "shipped to the wrong address"]],
  quality: ["Suppliers", ["sole came apart", "stitching is coming undone", "leather cracked after a week", "leaked in light rain"]],
  returns: ["Customer Service", ["refund has not arrived", "return label would not print", "still waiting for my money", "exchange was refused"]],
  price: ["Pricing", ["cheaper elsewhere", "coupon did not apply", "price dropped the next day", "charged more than the tag"]],
};
const VAGUE = ["not what I expected", "something went wrong with my order", "please contact me"];
// weekly ad spend, sales really caused by each $1, and what the ad platform claims
const SPEND = { search: { base: 900000, roi: 1.2, claim: 5.2 }, social: { base: 600000, roi: 2.4, claim: 3.9 }, video: { base: 500000, roi: 1.7, claim: 0.9 } };
const STEPS = ["visit", "cart", "checkout", "payment", "order"];
// the usual share of shoppers who go on from each step; phones bring 70% of visits
const USUAL = { phone: [0.06, 0.55, 0.75, 0.82], computer: [0.08, 0.62, 0.80, 0.86] }, DEVICE = { phone: 0.7, computer: 0.3 };
// weeks of stock on hand, by shoe type and region
const COVER = [[14, 17, 12, 19], [9, 15, 21, 11], [12, 9, 16, 14], [22, 31, 25, 18], [7, 25, 13, 5.5], [6.2, 18, 11, 8]], LOW = 5, HIGH = 26;
// name, owner, % done, % planned by now, open risks, benefit a month once live
const INITIATIVES = [["New website checkout", "Online", 62, 55, 1, 900000], ["Loyalty app", "Marketing", 40, 61, 3, 650000], ["Warehouse robots", "Operations", 30, 34, 0, 1100000],
  ["Move data to the cloud", "Technology", 74, 70, 1, 400000], ["Pick up in store", "Stores", 55, 80, 4, 800000], ["Supplier website", "Buying", 88, 85, 0, 250000]];
const CONTRACTS = [["Cloud hosting", "Vendor A", 45, 6800000, "Renews by itself unless we give notice 30 days ahead", 61],
  ["Customer database", "Vendor B", 120, 2900000, "Price may rise 7% at renewal", 48], ["Store checkout software", "Vendor C", 75, 4200000, "Unused licences can be removed at renewal only", 55],
  ["Reporting tool", "Vendor D", 210, 1100000, "We may leave at any time with 60 days' notice", 92], ["Card payments", "Vendor E", 25, 5400000, "The volume discount ends unless we agree a new one", 80]];
const BASE_ASKS = 620;                           // questions a day to the data assistant, from about 350 colleagues

/* ---------- writing numbers ---------- */
const money = (x) => {
  const short = (v, d) => (d ? v.toFixed(d).replace(/\.?0+$/, "") : v.toFixed(0));
  const a = Math.abs(x), s = x < 0 ? "-$" : "$";
  if (a >= 999.5e6) return s + short(a / 1e9, 2) + "B";
  if (a >= 999500) return s + short(a / 1e6, a >= 99.5e6 ? 0 : a >= 9.95e6 ? 1 : 2) + "M";
  if (a >= 9999.5) return s + Math.round(a / 1000) + "K";
  return s + Math.round(a).toLocaleString("en-US");
};
const num = (x) => (Math.abs(x) >= 999500 ? (x / 1e6).toFixed(Math.abs(x) >= 9.95e6 ? 0 : 1) + " million" : Math.round(Math.abs(x) >= 1e5 ? x / 1000 : x).toLocaleString("en-US") + (Math.abs(x) >= 1e5 ? ",000" : ""));
const pct = (x) => (100 * x).toFixed(0) + "%";

/* ---------- random numbers ---------- */
let seed = 7;
const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const bell = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
/** How many of n people do something with chance p. */
function outOf(n, p) {
  if (n * p > 20 && n * (1 - p) > 20) return Math.max(0, Math.min(n, Math.round(n * p + bell() * Math.sqrt(n * p * (1 - p)))));
  let k = 0;
  if (n > 200) { for (let left = Math.exp(-n * p), t = rnd(); t > left && k < n; t *= rnd()) k++; return k; }
  for (let i = 0; i < n; i++) k += rnd() < p;
  return k;
}
const about = (mean) => (mean > 20 ? Math.max(0, Math.round(mean + bell() * Math.sqrt(mean))) : outOf(10000, mean / 10000));
