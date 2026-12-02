import { createContext, useContext } from "react";
import type { TagOption } from "@/lib/tags";

// What the tag chips, the picker and My tags need besides the tags themselves: who I am, my
// rights (Odoo's project manager group), and the three tag actions. Each answers with the
// server's refusal, or undefined when it worked. The live one is TagsProvider; the gallery
// gives sample ones. Without a provider nothing is changeable (no popover, no My tags).
export type TagsApi = {
  me: string;
  isManager: boolean;
  recolour: (tag: TagOption, color: number) => Promise<string | undefined>;
  rename: (tag: TagOption, label: string) => Promise<string | undefined>;
  remove: (tag: TagOption) => Promise<string | undefined>;
  openMyTags?: () => void;
};

export const TagsContext = createContext<TagsApi>({
  me: "",
  isManager: false,
  recolour: async () => "Not available here",
  rename: async () => "Not available here",
  remove: async () => "Not available here",
});

export const useTagsApi = () => useContext(TagsContext);
