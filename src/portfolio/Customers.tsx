import { usd } from "../deals/logic.ts";
import type { CustomerList } from "./customers.ts";

/** The page before the owner's values: who they have won with, by industry. */
export function Customers({ c }: { c: CustomerList }) {
  const { all } = c;
  return <><section className="p-two p-cust"><h2>The Customer List</h2>
    <p className="lead2">{all.fortune ? `${all.fortune} of my ${all.customers} customers ${all.fortune === 1 ? "is" : "are"} in the Fortune 500.` : `${all.customers} ${all.customers === 1 ? "customer" : "customers"}, by industry.`}</p>
    <table className="led"><thead><tr>{["Industry", "Customers", "Deals", "Fortune 500", "Largest deal", "Total"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{c.rows.map((r) => <tr key={r.industry}><th scope="row">{r.industry}</th><td>{r.customers}</td><td>{r.deals}</td><td>{r.fortune || "–"}</td><td>{usd(r.largest)}</td><td><b>{usd(r.total)}</b></td></tr>)}</tbody>
      <tfoot><tr><th scope="row">Total</th><td>{all.customers}</td><td>{all.deals}</td><td>{all.fortune || "–"}</td><td>{usd(all.largest)}</td><td><b>{usd(all.total)}</b></td></tr></tfoot></table>
    {all.fortune > 0 && <p className="what">“Fortune 500” counts customers.</p>}</section>
    <section className="p-big"><h2>{c.top.length === 5 ? "Five Largest Deals" : "Largest Deals"}</h2><ol>{c.top.map((d, i) => <li key={i}><span>{d.what}</span><span>{d.revenue && `${d.revenue} revenue`}</span><span>{d.year}</span><b>{usd(d.size)}</b></li>)}</ol></section></>;
}
