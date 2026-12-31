import type { WorkspaceListing } from "@x21labs/beam-plugin-sdk";
import type { VaultState } from "./vaults.ts";
import type { Draft } from "./draft.ts";

export interface Recovery {
  workspace: string;
  draft: Draft;
  original?: Draft;
  conflict?: boolean;
  modified: number;
}
export interface State extends VaultState {
  imagePreview?: boolean;
  draftKey?: string;
  editedAt?: number;
  recovered: { key: string; title: string; modified: number }[];
  data: WorkspaceListing | null;
  query: string;
  filter: string;
  pins: Set<string>;
  selected?: string;
  draft?: Draft;
  original?: Draft;
  focus?: string;
  conflict?: boolean;
  error?: string;
  titleError?: string;
  remappedIds?: Record<string, string | null>;
  group?: { name: string; parent: string; path?: string; error?: string };
}
