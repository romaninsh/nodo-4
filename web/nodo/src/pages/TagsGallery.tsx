import { useState, type ReactNode } from "react";
import { TagsContext, type TagsApi } from "@/components/tags/TagsContext";
import { TagColorPopover } from "@/components/tags/TagColorPopover";
import { MyTagsView, type MyTagsMode } from "@/components/tags/MyTagsView";
import { CardTagChips } from "@/components/board/cardParts";
import { TagCell } from "@/components/TagCell";
import { TagField } from "@/components/form/ChipFields";
import { tagClass } from "@/lib/palette";
import { cn } from "@/lib/utils";
import type { NewTag, TagOption } from "@/lib/tags";

// /gallery, chunk 06: tags in every state, on sample data (no server). Spec:
// agents/chunks/06-tags/notes/*.md and the approved mockups/my-tags.html.

const SAMPLE: TagOption[] = [
  { id: "19", label: "Analyst2Tag", color: 7, createUid: 2, creatorName: "Mitchell Admin", todoCount: 0, myTodoCount: 0 },
  { id: "18", label: "AnalystNewTag", color: 8, createUid: 2, creatorName: "Mitchell Admin", onMyTodos: true, todoCount: 1, myTodoCount: 1 },
  { id: "8", label: "Architecture", color: 9, createUid: 1, creatorName: "OdooBot", onProject: true, todoCount: 0 },
  { id: "1", label: "Bug", color: 8, createUid: 1, creatorName: "OdooBot", todoCount: 0, projectTaskCount: 1 },
  { id: "44", label: "Errands", color: 2, createUid: 5, creatorName: "Marc Demo", onMyTodos: true, todoCount: 4, myTodoCount: 2 },
  { id: "12", label: "Finance", color: 8, createUid: 1, creatorName: "OdooBot", onMyTodos: true, todoCount: 3, myTodoCount: 3 },
  { id: "14", label: "Home", color: 1, createUid: 1, creatorName: "OdooBot", onMyTodos: true, todoCount: 2, myTodoCount: 1 },
  { id: "42", label: "Marc's hidden tag", color: 0, createUid: 5, creatorName: "Marc Demo", todoCount: 0 },
  { id: "40", label: "Marc's list", color: 3, createUid: 5, creatorName: "Marc Demo", onMyTodos: true, todoCount: 1, myTodoCount: 1 },
  { id: "43", label: "Marc's old tag", color: 5, createUid: 5, creatorName: "Marc Demo", todoCount: 0, projectTaskCount: 1 },
  { id: "41", label: "Marc's project tag", color: 6, createUid: 5, creatorName: "Marc Demo", onProject: true, todoCount: 0 },
  { id: "11", label: "Office", color: 4, createUid: 1, creatorName: "OdooBot", onMyTodos: true, todoCount: 10, myTodoCount: 9 },
  { id: "15", label: "Work", color: 9, createUid: 1, creatorName: "OdooBot", onMyTodos: true, todoCount: 5, myTodoCount: 5 },
];

// Sample actions: recolour and rename change the sample rows; rename refuses a name in use.
function useSampleApi(me: string, isManager: boolean, rows: TagOption[], setRows: (r: TagOption[]) => void): TagsApi {
  return {
    me,
    isManager,
    recolour: async (tag, color) => (setRows(rows.map((r) => (r.id === tag.id ? { ...r, color } : r))), undefined),
    rename: async (tag, label) => {
      if (rows.some((r) => r.id !== tag.id && r.label.toLowerCase() === label.toLowerCase())) return `A tag named ${label} already exists`;
      setRows(rows.map((r) => (r.id === tag.id ? { ...r, label } : r)));
      return undefined;
    },
    remove: async (tag) => (setRows(rows.filter((r) => r.id !== tag.id)), undefined),
    openMyTags: () => {},
  };
}

function SampleMyTags({ me, isManager, mode: startMode, query: startQuery = "", phone, only, demo }: { me: string; isManager: boolean; mode: MyTagsMode; query?: string; phone: boolean; only?: (t: TagOption) => boolean; demo?: { renaming?: string; text?: string; error?: string } }) {
  const [rows, setRows] = useState(only ? SAMPLE.filter(only) : SAMPLE);
  const [mode, setMode] = useState(startMode);
  const [query, setQuery] = useState(startQuery);
  const api = useSampleApi(me, isManager, rows, setRows);
  // The server filters and sorts; here the sample does it.
  const shown = rows.filter((r) => (mode === "all" || String(r.createUid) === me) && r.label.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <TagsContext.Provider value={api}>
      <MyTagsView rows={shown} mode={mode} query={query} onMode={setMode} onQuery={setQuery} onClose={() => {}} phone={phone} demo={demo} />
    </TagsContext.Provider>
  );
}

function Pair({ title, note, children }: { title: string; note?: string; children: (phone: boolean) => ReactNode }) {
  return (
    <section className="mb-10">
      <h3 className="font-semibold">{title}</h3>
      {note && <p className="mb-2 text-sm text-muted-foreground">{note}</p>}
      <div className="flex flex-wrap items-start gap-6">
        <div className="h-[520px] w-[620px] overflow-hidden rounded-lg border bg-card shadow-sm">{children(false)}</div>
        <div className="h-[520px] w-[375px] overflow-hidden rounded-[1.5rem] border-4 border-foreground/80 bg-card shadow-sm">{children(true)}</div>
      </div>
    </section>
  );
}

const many = (n: number, hidden = 0) => [
  ...Array.from({ length: n }, (_, i) => ({ id: `t${i}`, label: `Tag ${String(i + 1).padStart(2, "0")}`, color: (i % 11) + 1 })),
  ...Array.from({ length: hidden }, (_, i) => ({ id: `h${i}`, label: `Hidden ${i + 1}`, color: 0 })),
];

export function TagsGallery() {
  const [rows, setRows] = useState(SAMPLE);
  const mitchell = useSampleApi("2", true, rows, setRows);
  const marc = useSampleApi("5", false, rows, setRows);
  const [ids, setIds] = useState(["18", "11"]);
  const [fresh, setFresh] = useState<NewTag[]>([{ name: "Garden" }, { name: "Printer", color: 7 }]);
  return (
    <div>
      <h2 className="mb-1 text-xl font-semibold">Tags (chunk 06)</h2>
      <p className="mb-6 text-sm text-muted-foreground">Sample data. Mitchell Admin is a project manager (changes any tag); Marc Demo changes only the tags he created that no project uses.</p>

      <section className="mb-10">
        <h3 className="font-semibold">Card chips</h3>
        <p className="mb-2 text-sm text-muted-foreground">No tags; one hidden tag only (no chip row); 8 (all show); 9 (7 and "+2", click it); 12 with 2 hidden (8 visible: all show).</p>
        <div className="flex flex-wrap items-start gap-4">
          {[many(0), many(0, 1), many(8), many(9), many(8, 2)].map((t, i) => (
            <div key={i} className="w-64 rounded-lg border bg-card p-3 text-sm">
              <p className="font-medium">Card {i + 1}</p>
              <CardTagChips tags={t} />
            </div>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h3 className="font-semibold">Tags field (form) as Mitchell</h3>
        <p className="mb-2 text-sm text-muted-foreground">
          Click a chip's name: the colour popover (saved at once, Undo in the toast). The "new" chips are created on Save; click one to pick its colour. Click into the box: tags on my to-dos first, "Other tags", every tag in a scrolling list, Create, then "Manage my tags…".
        </p>
        <TagsContext.Provider value={mitchell}>
          <div className="w-[640px] rounded-lg border bg-card py-2">
            <TagField ids={ids} newTags={fresh} tags={rows} onChange={(a, b) => (setIds(a), setFresh(b))} phone={false} />
          </div>
          <div className="mt-3 w-[640px] rounded-lg border bg-card py-2">
            <TagField ids={[]} newTags={[]} tags={rows} onChange={() => {}} phone={false} defaultText="ana" />
          </div>
        </TagsContext.Provider>
        <p className="mt-4 mb-2 text-sm text-muted-foreground">As Marc: Office and Home were created by OdooBot, so their chips have no popover, only a tooltip saying who may change them.</p>
        <TagsContext.Provider value={marc}>
          <div className="w-[640px] rounded-lg border bg-card py-2">
            <TagField ids={["11", "14", "40"]} newTags={[]} tags={rows} onChange={() => {}} phone={false} />
          </div>
        </TagsContext.Provider>
      </section>

      <section className="mb-10">
        <h3 className="font-semibold">Colour popover</h3>
        <p className="mb-2 text-sm text-muted-foreground">Odoo's 11 colours with their names as tooltips, ✓ on the current one, "Hide on cards" (unticking gives back the colour it had, else Red). A new tag's chip has no "Hide on cards".</p>
        <div className="flex gap-40">
          <TagColorPopover color={3} label="Colour of Marc's list" onPick={() => {}} restoreTo={7}>
            <button type="button" className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(3))}>
              Marc's list (click)
            </button>
          </TagColorPopover>
          <TagColorPopover color={0} label="Colour of Marc's hidden tag" onPick={() => {}} restoreTo={7}>
            <button type="button" className={cn("rounded-full px-2 py-0.5 text-xs", tagClass(0))}>
              Marc's hidden tag (click: "Hide on cards" ticked)
            </button>
          </TagColorPopover>
        </div>
      </section>

      <section className="mb-10">
        <h3 className="font-semibold">The list's Tags cell</h3>
        <p className="mb-2 text-sm text-muted-foreground">Hidden tags show (grey), as in Odoo's list. A click opens the Tags field: ✓ Save or Enter saves, Esc or a click outside discards; with several rows ticked the change asks first and goes to all of them.</p>
        <TagsContext.Provider value={mitchell}>
          <div className="flex flex-wrap gap-4">
            <div className="w-64 rounded border p-2"><TagCell ids={["18", "11"]} tags={rows} onSave={async () => undefined} /></div>
            <div className="w-64 rounded border p-2"><TagCell ids={["42", "14"]} tags={rows} onSave={async () => undefined} /></div>
            <div className="w-64 rounded border p-2"><TagCell ids={[]} tags={rows} onSave={async () => "To-do 300 can't be changed: it is not one of yours"} /></div>
          </div>
        </TagsContext.Provider>
      </section>

      <Pair title="My tags: Marc, Mine" note="His tags A-Z: colour dot (the popover), on N to-dos, Rename, Delete (asks with the to-do count). Marc's old tag is on a project task: no Delete. Marc's project tag is locked. On a phone the actions are under ⋮.">
        {(phone) => <SampleMyTags me="5" isManager={false} mode="mine" phone={phone} />}
      </Pair>
      <Pair title="My tags: Marc, All tags" note="Everyone's tags; the ones he may not change show who created them or that a project uses them.">
        {(phone) => <SampleMyTags me="5" isManager={false} mode="all" phone={phone} />}
      </Pair>
      <Pair title="My tags: Mitchell (project manager), All tags" note="No locks; still no Delete for a tag project tasks use (Bug, Marc's old tag).">
        {(phone) => <SampleMyTags me="2" isManager mode="all" phone={phone} />}
      </Pair>
      <Pair title="Rename refused" note='Rename in place: Save / Discard, Enter / Esc. "office" is in use (any case).'>
        {(phone) => <SampleMyTags me="5" isManager={false} mode="mine" phone={phone} demo={{ renaming: "40", text: "office", error: "A tag named office already exists." }} />}
      </Pair>
      <Pair title="Empty: no tags yet, and no match">
        {(phone) => (
          <div className="grid h-full grid-rows-2">
            <SampleMyTags me="8" isManager={false} mode="mine" phone={phone} />
            <SampleMyTags me="5" isManager={false} mode="mine" query="zzz" phone={phone} />
          </div>
        )}
      </Pair>
    </div>
  );
}
