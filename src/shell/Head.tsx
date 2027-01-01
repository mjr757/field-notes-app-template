import type { ReactNode } from "react";
import { Help } from "./Nav.tsx";

interface Head {
  /** In Title Case. It never changes with the numbers on the page, so it always takes one line. */
  title: string;
  /** One short sentence. Up to about 85 characters stays on one line on a laptop and two on a phone. */
  lead: ReactNode;
  help?: string;
  /** Quieter buttons, left of the main one. */
  more?: ReactNode;
  /** The page's main button. It always takes the top right corner. */
  main?: ReactNode;
  /** Switches that change what the page shows, such as Day, Week and Month. */
  views?: ReactNode;
}

/** The top of every page: title, one line, buttons and switches, always in the same places. */
export const PageHead = ({ title, lead, help, more, main, views }: Head) => <header className="ph noprint">
  <h1>{title}</h1><p className="lead dim">{lead}</p>
  {(help || more || main) && <div className="acts">{help && <Help on={help} />}{more}{main}</div>}
  {views && <div className="views">{views}</div>}
</header>;
