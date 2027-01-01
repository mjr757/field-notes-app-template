import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";
import { plural } from "../data.ts";
import { Field } from "../career/Forms.tsx";
import { amount, TERMS, withCommas } from "./logic.ts";

/** A dollar amount typed in full. The commas fill themselves in, and the cursor stays beside the digit the owner was typing. */
export function Money({ value, set, ...rest }: { value: string; set: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const box = useRef<HTMLInputElement>(null), after = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (after.current === null || !box.current) return;
    let at = value.length, left = after.current;
    after.current = null;
    while (at > 0 && left > 0) if (value[--at] !== ",") left--;
    box.current.setSelectionRange(at, at);
  }, [value]);
  const change = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = e.target.value;
    after.current = t.slice(e.target.selectionStart ?? t.length).replaceAll(",", "").length;
    const next = withCommas(t);
    e.target.setCustomValidity(next && !amount(next) ? "Type the full number, such as 418,250." : "");
    set(next);
  };
  return <input {...rest} ref={box} className="txt" type="text" inputMode="numeric" autoComplete="off" maxLength={16} value={value} onChange={change} />;
}

/** How many years the customer signed for. It starts unsaid, so nothing is assumed. */
export const Term = ({ value, set }: { value: number | null; set: (years: number | null) => void }) => <Field label="Contract length"><select className="txt" value={value ?? ""} onChange={(e) => set(Number(e.target.value) || null)}><option value="">Not said yet</option>{TERMS.map((n) => <option key={n} value={n}>{plural(n, "year")}</option>)}</select></Field>;
