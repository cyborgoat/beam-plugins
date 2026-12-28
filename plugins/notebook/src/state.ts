import type { WorkspaceListing } from "@x21labs/beam-plugin-sdk";
import type { Draft } from "./draft.ts";

export interface Recovery {
  workspace: string;
  draft: Draft;
  original?: Draft;
  modified: number;
}
export interface State {
  draftKey?: string;
  editedAt?: number;
  recovered: { key: string; title: string; modified: number }[];
  data: WorkspaceListing | null;
  query: string;
  filter: string;
  pins: Set<string>;
  selected?: string;
  trashRevision?: { itemId: string; revision: string };
  draft?: Draft;
  original?: Draft;
  focus?: string;
  reading?: boolean;
  conflict?: boolean;
  error?: string;
  group?: { name: string; parent: string; error?: string };
}
