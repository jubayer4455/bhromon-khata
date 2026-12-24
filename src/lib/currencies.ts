export const FOREIGN_CURRENCIES = [
  { code: "INR", label: "INR (₹)", defaultRate: "1.42" },
  { code: "USD", label: "USD ($)", defaultRate: "120" },
  { code: "THB", label: "THB (฿)", defaultRate: "3.55" },
  { code: "NPR", label: "NPR (₨)", defaultRate: "0.89" },
  { code: "MYR", label: "MYR (RM)", defaultRate: "27" },
  { code: "AED", label: "AED", defaultRate: "32.7" },
  { code: "EUR", label: "EUR (€)", defaultRate: "128" },
] as const;

export const QUICK_ADD_AMOUNTS = [100, 500, 1000, 2000] as const;
