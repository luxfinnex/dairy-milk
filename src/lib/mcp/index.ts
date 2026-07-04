import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listCows from "./tools/list-cows";
import listMilkRecords from "./tools/list-milk-records";
import recordMilk from "./tools/record-milk";
import listCustomers from "./tools/list-customers";
import listSales from "./tools/list-sales";
import recordSale from "./tools/record-sale";
import dailySummary from "./tools/daily-summary";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "family-dairy-mcp",
  title: "Family Dairy Farm",
  version: "0.1.0",
  instructions:
    "Tools for the Family Dairy Farm management app. Read/write cows, milk production records, customers, sales (KES), family consumption, and daily summaries. Dates are YYYY-MM-DD. Currency is Kenyan Shillings.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listCows, listMilkRecords, recordMilk, listCustomers, listSales, recordSale, dailySummary],
});
