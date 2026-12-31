import { transfer } from "./transfer.ts";
import "./widgets.ts";
import {
  defineCommand,
  definePlugin,
  shortcuts,
  type ActionItem,
  type CommandContext,
  type PluginView,
} from "@x21labs/beam-plugin-sdk";
import {
  add,
  blank,
  date,
  day,
  encode,
  frequencies,
  key,
  load,
  matches,
  palette,
  range,
  resolve,
  uid,
  validDate,
  when,
  write,
  type Data,
  type Event,
  type Group,
} from "./model.ts";
import { readCalendar } from "./import.ts";
import { tools, mentionItems, mentionBrowser } from "./tools.ts";

interface State {
  data: Data;
  raw: string | null;
  date: string;
  filter: string[];
  mode: "month" | "search" | "calendars";
  query: string;
  detail?: string;
  draft?: Event;
  group?: Group;
  original?: string;
  editing?: string;
  error?: string;
  conflict?: boolean;
  preview?: ReturnType<typeof readCalendar>;
  destination?: string;
  direct?: boolean;
  importPage?: boolean;
}
const create = { id: "new", label: "New Event", icon: "plus", keybinding: shortcuts.new };
const search = { id: "search", label: "Search Events", icon: "search", keybinding: "mod+KeyF" };
const manage = { id: "calendars", label: "Manage Calendars" };
const importAction = { id: "import", label: "Import .ics File" };
const details = { id: "details", label: "Event Details" };
const addGroup = { id: "newGroup", label: "New Calendar", keybinding: shortcuts.new };
const editGroup = { id: "editGroup", label: "Edit Calendar", icon: "pencil", keybinding: shortcuts.edit };
const options = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const remove = (id: string, label: string, title: string): ActionItem => ({
  id,
  label,
  style: "destructive", icon: "trash",
  confirmation: { title: label + "?", description: title, confirmLabel: "Delete" },
});
function actions(e: Event): ActionItem[] {
  const series = e.id.includes("@");
  return [
    { id: "edit", label: series ? "Edit This Occurrence" : e.repeat === "never" ? "Edit Event" : "Edit Entire Series",
      icon: "pencil", keybinding: shortcuts.edit },
    ...(series ? [{ id: "series", label: "Edit Entire Series" }] : []),
    { id: "copy", label: "Duplicate", icon: "copy", keybinding: shortcuts.duplicate },
    {
      ...remove("delete", series ? "Delete This Occurrence" : e.repeat === "never" ? "Delete Event" : "Delete Entire Series", e.title),
      keybinding: series || e.repeat === "never" ? shortcuts.delete : undefined,
    },
    ...(series ? [remove("deleteSeries", "Delete Entire Series", e.title)] : []),
  ];
}
function editor(s: State, draft: Event | Group, editing?: string) {
  s.editing = editing;
  s.original = JSON.stringify(draft);
  if ("start" in draft) s.draft = draft;
  else s.group = draft;
}
async function pick(s: State, ctx: CommandContext) {
  s.importPage = true;
  const [file] = await ctx.files.pick({ multiple: false });
  if (!file) return;
  try {
    s.preview = readCalendar(await ctx.readCalendar(file.id), s.data);
    s.destination = s.filter.length === 1 ? s.filter[0] : s.data.primary;
  } finally {
    await ctx.files.delete(file.id);
  }
}
function render(s: State): PluginView {
  const { data, draft: e, group: g, preview } = s;
  const submitLabel = e ? "Save Event" : "Save Calendar";
  const common = {
    kind: "form" as const,
    canGoBack: !s.direct || s.mode === "search",
    dirty: s.original !== JSON.stringify(e ?? g),
    confirmLeave: {},
    submitActionId: "save",
    submitLabel,
    actions: [{ id: "save", label: submitLabel, keybinding: shortcuts.save }],
    notice: s.error,
  };
  const calendars = data.calendars.map((c) => ({ label: c.name, value: c.id, color: c.color }));
  if (g)
    return {
      ...common,
      title: s.editing ? "Edit Calendar" : "New Calendar",
      navigationKey: "group",
      fields: [
        { kind: "text", label: "Name", id: "name", value: g.name, required: true, autoFocus: true, maxLength: 64 },
        {
          kind: "select",
          label: "Color",
          id: "color",
          value: g.color,
          options: options(Object.keys(palette)).map((o) => ({ ...o, color: o.value as Group["color"] })),
        },
      ],
    };
  if (e) {
    const single = s.editing?.includes("@");
    return {
      ...common,
      navigationKey: "editor",
      title: single ? "Edit Occurrence" : s.editing ? "Edit Event" : "New Event",
      composition: {
        kind: "grouped",
        icon: "calendar",
        titleField: "title",
        groups: [
          [
            ["calendar", "allDay"],
            ["start", "end"],
            ...(!single ? [e.repeat === "never" ? ["repeat", "reminder"] : ["repeat", "until"]] : []),
            ...(single || e.repeat !== "never" ? [["reminder"]] : []),
          ],
          [["location"], ["notes"]],
        ],
      },
      fields: [
        {
          kind: "text",
          id: "title",
          label: "Title",
          placeholder: "Event title",
          value: e.title,
          autoFocus: true,
          required: true,
          maxLength: 200,
        },
        { kind: "select", id: "calendar", label: "Calendar", value: e.calendar, options: calendars },
        { kind: "checkbox", id: "allDay", label: "All day", value: e.allDay ? "true" : "false" },
        ...(e.allDay
          ? [
              { kind: "date" as const, id: "start", label: "Start", value: day(e.start) },
              { kind: "date" as const, id: "end", label: "Last day", value: e.end ? add(e.end, -1) : "" },
            ]
          : [
              { kind: "datetime" as const, id: "start", label: "Start", value: e.start },
              { kind: "datetime" as const, id: "end", label: "End", value: e.end },
            ]),
        ...(!single
          ? [
              {
                kind: "select" as const,
                id: "repeat",
                label: "Repeat",
                value: e.repeat,
                options: options(frequencies),
              },
            ]
          : []),
        ...(!single && e.repeat !== "never"
          ? [
              {
                kind: "date" as const,
                id: "until",
                label: "Repeat until",
                value: e.until,
                presets: [{ value: "", label: "No end date" }],
              },
            ]
          : []),
        {
          kind: "select",
          id: "reminder",
          label: e.allDay ? "Reminder (9 AM)" : "Reminder",
          value: e.reminder || "none",
          options: [
            "None",
            "At start",
            "5 minutes before",
            "10 minutes before",
            "15 minutes before",
            "30 minutes before",
            "1 hour before",
            "1 day before",
          ].map((label, i) => ({ label, value: ["none", "0", "5", "10", "15", "30", "60", "1440"][i] })),
        },
        { kind: "text", id: "location", label: "Location", value: e.location },
        { kind: "textarea", id: "notes", label: "Notes", value: e.notes, rows: 10 },
      ],
    };
  }
  if (s.importPage) {
    if (!preview?.events.length)
      return {
        kind: "detail",
        canGoBack: !s.direct,
        navigationKey: "pick",
        title: "Import Calendar",
        body:
          s.error ??
          (preview
            ? "No new events · " + preview.duplicates + " duplicates · " + preview.skipped + " unsupported"
            : "Choose an iCalendar (.ics) file up to 2 MB."),
        metadata: [],
        primaryAction: importAction,
        actions: [importAction],
      };
    return {
      kind: "form",
      title: "Import Calendar",
      canGoBack: !s.direct,
      navigationKey: "preview",
      submitLabel: "Import " + preview.events.length + " events",
      submitActionId: "importSave",
      notice: s.error ?? preview.duplicates + " duplicates · " + preview.skipped + " unsupported · Reminders off",
      fields: [
        { kind: "select", id: "destination", label: "Calendar", options: calendars, value: s.destination! },
      ],
      outputs: preview.events.slice(0, 30).map((ev) => ({ label: ev.title, value: when(ev) })),
    };
  }
  const status = s.error ? { kind: "error" as const, message: s.error } : undefined;
  const detail = s.detail && resolve(data, s.detail);
  if (detail)
    return {
      kind: "detail",
      navigationKey: "detail",
      canGoBack: true,
      title: detail.title,
      body: detail.notes,
      metadata: [
        { label: "When", value: when(detail) },
        { label: "Calendar", value: data.calendars.find((c) => c.id === detail.calendar)!.name },
        { label: "Location", value: detail.location || "—" },
        { label: "Repeat", value: detail.repeat + (detail.until ? " until " + detail.until : "") },
        {
          label: "Reminder",
          value:
            detail.reminder === ""
              ? "None"
              : detail.reminder === "0"
                ? "At start"
                : detail.reminder + " min before",
        },
      ],
      primaryAction: actions(detail)[0],
      actions: actions(detail),
      status,
    };
  if (s.mode === "calendars")
    return {
      kind: "list",
      title: "Calendars",
      canGoBack: true,
      navigationKey: s.mode,
      status,
      headerActions: [addGroup],
      actions: [addGroup],
      sections: [
        {
          id: "all",
          title: "Calendars",
          items: data.calendars.map((c) => ({
            id: c.id,
            title: c.name,
            leading: { kind: "icon", icon: "calendar", color: c.color },
            meta: c.id === data.primary ? "Default" : undefined,
            openAction: editGroup,
            actions: [
              editGroup,
              ...(c.id !== data.primary
                ? [
                    { id: "default", label: "Make Default" },
                    remove("removeGroup", "Delete Calendar", c.name + " · Only empty calendars can be deleted."),
                  ]
                : []),
            ],
          })),
        },
      ],
    };
  const row = (ev: Event) => {
    const c = data.calendars.find((c) => c.id === ev.calendar)!;
    return {
      id: ev.id,
      title: ev.title,
      subtitle: [c.name, ev.location].filter(Boolean).join(" · "),
      leading: { kind: "icon" as const, icon: "calendar", color: c.color },
      openAction: details,
      actions: [details, ...actions(ev)],
    };
  };
  const filter = {
    id: "calendars",
    value: s.filter.join(",") || "all",
    label:
      s.filter.length === 1
        ? data.calendars.find((c) => s.filter.includes(c.id))!.name
        : s.filter.length
          ? s.filter.length + " calendars"
          : "All Calendars",
    groups: [
      {
        options: [
          { value: "all", label: "All Calendars", checked: !s.filter.length },
          ...calendars.map((c) => ({ ...c, checked: s.filter.includes(c.value) })),
        ],
      },
    ],
  };
  if (s.mode === "search")
    return {
      kind: "list",
      title: "Search Calendar",
      navigationKey: "search",
      canGoBack: !s.direct,
      filter,
      status,
      searchValue: s.query,
      searchPlaceholder: "Search events, notes and locations",
      actions: [create],
      sections: [
        {
          id: "found",
          title: "Events",
          items: data.events
            .filter((ev) => (!s.filter.length || s.filter.includes(ev.calendar)) && matches(ev, s.query))
            .sort((a, b) => a.start.localeCompare(b.start))
            .map((ev) => ({ ...row(ev), meta: when(ev) })),
        },
      ],
    };
  const first = add(s.date.slice(0, 8) + "01", -7),
    last = add(s.date, 62);
  const events = range(data, first, last, s.filter).flatMap((ev) => {
    const result = [];
    for (
      let d = day(ev.start) < first ? first : day(ev.start);
      d.length === 10 && d <= last && d + "T00:00" < ev.end;
      d = add(d, 1)
    ) {
      result.push({
        ...row(ev),
        id: ev.id + "#" + d,
        date: d,
        color: data.calendars.find((c) => c.id === ev.calendar)!.color,
        time: ev.allDay
          ? "All day"
          : (day(ev.start) === d ? ev.start.slice(11) : "…") +
            " – " +
            (day(ev.end) === d ? ev.end.slice(11) : "…"),
      });
    }
    return result;
  });
  return {
    kind: "calendar",
    title: "Calendar",
    navigationKey: "month",
    canGoBack: false,
    agenda: true,
    date: s.date,
    showCounts: true,
    events,
    filter,
    status,
    headerActions: [search, create],
    primaryAction: create,
    actions: [create, search, manage, importAction],
  };
}

const command = defineCommand<State>({
  async init(ctx) {
    const raw = await ctx.storage.get(key),
      data = load(raw);
    const arg = ctx.argument ?? "",
      widget = arg.startsWith("widget:"),
      target = arg.replace(/^(widget:|beam:reminder:)/, "");
    const filter: string[] = widget
      ? (JSON.parse(ctx.preferences["widget.selections"] ?? "{}").calendars ?? [])
      : [];
    const s: State = {
      data,
      raw,
      date: validDate(target) ? target : date(),
      query: "",
      filter: filter.filter((id) => data.calendars.some((c) => c.id === id)),
      mode: "month",
    };
    if (ctx.commandId === "search") {
      s.query = arg;
      s.mode = "search";
      s.direct = true;
    } else if (ctx.commandId === "new") {
      editor(s, blank(s.filter.length === 1 ? s.filter[0] : data.primary, s.date, widget ? "" : arg));
      s.direct = true;
    } else if (ctx.commandId === "import") {
      s.direct = true;
      try {
        await pick(s, ctx);
      } catch (err) {
        s.error = String(err);
      }
    } else if ((widget || arg.startsWith("beam:reminder:")) && !validDate(target)) {
      const e = resolve(data, target);
      if (e) {
        s.detail = e.id;
        s.date = day(e.start);
      } else s.error = "Event no longer available.";
    }
    return s;
  },
  render,
  async onEvent(event, s, ctx) {
    if (event.type === "agent_data_change") {
      const raw = await ctx.storage.get(key);
      if (s.raw !== raw) {
        const updated = load(raw);
        if (
          s.preview ||
          (s.draft &&
            s.editing &&
            JSON.stringify(resolve(s.data, s.editing)) !== JSON.stringify(resolve(updated, s.editing)))
        ) {
          s.conflict = true;
          s.error = "This entry changed. Reopen it before saving.";
        }
        s.raw = raw;
        s.data = updated;
        if (s.detail && !resolve(s.data, s.detail)) s.detail = undefined;
      }
      return;
    }
    if (event.type === "pop") {
      if (s.draft || s.group) {
        s.draft = undefined;
        s.group = undefined;
      } else if (s.detail) s.detail = undefined;
      else if (s.importPage) {
        s.preview = undefined;
        s.importPage = false;
      } else s.mode = "month";
      s.error = undefined;
      s.conflict = false;
      return;
    }
    if (event.type === "date_change") s.date = event.value;
    if (event.type === "search_change") s.query = event.value;
    if (event.type === "filter_change")
      s.filter =
        event.value === "all"
          ? []
          : s.filter.includes(event.value)
            ? s.filter.filter((x) => x !== event.value)
            : [...s.filter, event.value];
    if (event.type === "form_change") {
      const { fieldId: k, value: v } = event;
      if (!s.conflict) s.error = undefined;
      if (k === "destination") s.destination = v;
      if (s.group && (k === "name" || k === "color")) Object.assign(s.group, { [k]: v });
      const e = s.draft;
      if (!e) return;
      if (k === "allDay") {
        e.allDay = v === "true";
        if (!e.start || !e.end) {
          e.start = "";
          e.end = "";
        } else if (e.allDay) {
          e.start = day(e.start) + "T00:00";
          e.end = (e.end.endsWith("T00:00") ? day(e.end) : add(e.end, 1)) + "T00:00";
        } else {
          e.start = day(e.start) + "T09:00";
          e.end = add(e.end, -1) + "T10:00";
        }
      } else if (k === "start" || k === "end") {
        const next = e.allDay && v ? (k === "end" ? add(v, 1) : v) + "T00:00" : v;
        if (k === "start" && next && e.end <= next) e.end = e.allDay ? add(next, 1) + "T00:00" : localHour(next);
        e[k] = next;
      } else if (["title", "calendar", "notes", "location", "until", "repeat", "reminder"].includes(k)) {
        Object.assign(e, { [k]: k === "reminder" && v === "none" ? "" : v });
        if (e.repeat === "never") e.until = "";
      }
      return;
    }
    if (event.type !== "action" && event.type !== "form_submit") return;
    const a = event.actionId,
      id = ((event.type === "action" && event.itemId) || s.detail || "").split("#")[0];
    const base = id.split("@")[0],
      selected = resolve(s.data, id);
    const data = structuredClone(s.data);
    try {
      if (a === "new") return editor(s, blank(s.filter.length === 1 ? s.filter[0] : data.primary, s.date));
      if (a === "details" && selected) {
        s.detail = id;
        return;
      }
      if (a === "search" || a === "calendars") {
        s.mode = a;
        s.query = "";
        return;
      }
      if (a === "import") return await pick(s, ctx);
      if (a === "newGroup") return editor(s, { id: uid(), name: "", color: "blue" });
      const g = data.calendars.find((c) => c.id === id);
      if (a === "editGroup" && g) return editor(s, g, id);
      if (a === "series" && selected) return editor(s, data.events.find((e) => e.id === base)!, base);
      if (a === "edit" && selected) return editor(s, { ...selected }, id);
      if (a === "copy" && selected)
        return editor(s, {
          ...selected,
          id: uid(),
          repeat: "never",
          until: "",
          except: [],
          uid: undefined,
          parent: undefined,
        });
      if (s.conflict || (await ctx.storage.get(key)) !== s.raw)
        throw Error("Calendar changed. Reopen it to continue.");
      if (a === "default" && g) data.primary = id;
      else if (a === "removeGroup" && g && event.confirmed && id !== data.primary) {
        if (data.events.some((e) => e.calendar === id)) throw Error("Move the events to another calendar first.");
        data.calendars = data.calendars.filter((c) => c.id !== id);
      } else if ((a === "delete" || a === "deleteSeries") && event.confirmed && selected)
        write(data, a === "delete" ? id : base);
      else if (event.type === "form_submit" && s.draft) write(data, s.editing, { ...s.draft });
      else if (event.type === "form_submit" && s.group) {
        const name = s.group.name.trim();
        if (
          !name ||
          data.calendars.some((c) => c.id !== s.group!.id && c.name.toLowerCase() === name.toLowerCase())
        )
          throw Error("Enter a unique name.");
        data.calendars = [...data.calendars.filter((c) => c.id !== s.group!.id), { ...s.group, name }];
      } else if (event.type === "form_submit" && s.preview)
        data.events.push(...s.preview.events.map((e) => ({ ...e, calendar: s.destination! })));
      else return;
      const raw = encode(data);
      await ctx.storage.set(key, raw);
      s.filter = s.filter.filter((id) => data.calendars.some((c) => c.id === id));
      if (s.draft) s.date = day(s.draft.start);
      Object.assign(s, {
        raw,
        data,
        error: undefined,
        draft: undefined,
        group: undefined,
        preview: undefined,
        importPage: false,
        detail: undefined,
      });
      if (s.direct && s.mode !== "search") await ctx.popToRoot();
    } catch (err) {
      s.error = (err as Error).message;
    }
  },
});
function localHour(value: string) {
  const d = new Date(value);
  d.setHours(d.getHours() + 1);
  return date(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" + value.slice(14);
}
definePlugin({
  transfer,
  tools,
  mentionItems, mentionBrowser,
  preferredHeight: 820,
  commands: { open: command, new: command, search: command, today: command, import: command },
});
