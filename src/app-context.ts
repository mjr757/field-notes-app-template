import { createContext, useContext } from "react";
import type { Open, State } from "./data.ts";

export interface AppContext {
  s: State;
  open: (o: Open) => void;
  close: () => void;
  /** Runs a save, reloads everything, then shows a message with an optional undo. Errors reach the caller. */
  run: (work: () => Promise<unknown>, message?: string, undo?: () => Promise<unknown>) => Promise<void>;
  setDirty: (d: boolean) => void;
  roleId: string | undefined;
  setRoleId: (id: string) => void;
}
export const Ctx = createContext<AppContext>(null!);
export const useApp = () => useContext(Ctx);
