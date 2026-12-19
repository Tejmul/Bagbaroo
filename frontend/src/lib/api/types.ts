import type { components } from "./schema";

/** A shape from the backend's contract, by name: `Dto<"MeDto">`. */
export type Dto<K extends keyof components["schemas"]> = components["schemas"][K];

export type Role = "user" | "vendor" | "admin";
export type Money = Dto<"MoneyDto">;
/** A document as the editor writes it. The backend checks every node (SECURITY.md section 6). */
export interface RichNode {
  type: string;
  attrs?: { level?: number };
  content?: RichNode[];
  marks?: { type: string }[];
  text?: string;
}
export type RichDoc = Dto<"RichDocDto">;
export const emptyDoc: RichDoc = { type: "doc", content: [] };
