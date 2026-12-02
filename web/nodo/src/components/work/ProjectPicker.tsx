// My Tasks' quick add picker (quick-add-my-tasks.md): "To-do" (private, the default) or a project
// I may use that has stages, favourites first (the projects' own order). A native select: it is
// searchable by typing, keyboard-ready and a big target on a phone.
export type PickerProject = { id: string; label: string; favorite?: boolean };

export function ProjectPicker({ value, projects, onChange }: { value: string; projects: PickerProject[]; onChange: (v: string) => void }) {
  const favs = projects.filter((p) => p.favorite);
  const rest = projects.filter((p) => !p.favorite);
  return (
    <select aria-label="To-do or project" title="Add a private to-do, or a task in a project" className="h-11 max-w-44 shrink-0 rounded-md border bg-background px-1 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="todo">🔒 To-do</option>
      {favs.length > 0 && (
        <optgroup label="Favourite projects">
          {favs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label={favs.length ? "Other projects" : "Projects"}>
        {rest.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </optgroup>
    </select>
  );
}
