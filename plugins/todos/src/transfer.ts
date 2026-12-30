import type { TransferHandler, TransferRow } from "@x21labs/beam-plugin-sdk";
import { toIsoDate, type TodoItem } from "./model.ts";
import { validDate } from "./schedule.ts";
import { decodeTodos, snapshot } from "./storage.ts";

const pad = (n: number) => String(n).padStart(2, "0");
const scheduled = /\b(meet(?:ing)?|sync|interview|appointment|call|standup|stand-up|lunch|dinner|breakfast|review|class|lesson|workshop|webinar|demo|conference|flight|dentist|doctor|training|session|presentation|catch[- ]up|concert|reservation|visit|yoga|workout|party|brunch|rehearsal|check-in|checkup|consultation|roundtable|retrospective|town hall|1:1|one-on-one|show|match|ceremony|wedding|haircut|massage|therapy|pickup|webcast)\b|会议|开会|面试|约会|电话|聚餐|上课|看病|就诊|预约|讨论|培训|航班|聚会|午餐|晚餐|例会|见面|演示|讲座|体检|复诊|周会|早会|面诊|开庭|婚礼|演出|团建|健身|评审|答辩|报到|接机|复盘|会面|拜访|通话/i;
const deadline = /\b(deadline|due|before|by|remind|submit|finish|schedule|book|cancel|reschedule|prepare|send)\b|截止|提交|之前|提醒|取消|改期|准备|安排/i;

function time(match: RegExpMatchArray, inherited = "") {
  const [, prefix, hour, minutes, cn, suffix] = match;
  const period = prefix || suffix || inherited;
  let h = Number(hour);
  if (h > 23 || (period && (h > 12 || !h))) return;
  if (period) h = h % 12 + (/pm|下午|晚上|中午/i.test(period) ? 12 : 0);
  return pad(h) + ":" + (minutes || (cn === "半" ? "30" : cn || "00"));
}

export function proposal(task: TodoItem, group: string, today = new Date()): TransferRow | undefined {
  const { title, dueDate, reminder, repeat, id } = task;
  if (task.completed || !scheduled.test(title) || deadline.test(title)) return;
  const explicit = [...title.matchAll(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})日?/g)];
  const relative = title.match(/\b(today|tomorrow)\b|今天|明天|后天/i)?.[0];
  let day = dueDate;
  if (relative) {
    const d = new Date(today);
    d.setDate(d.getDate() + (/tomorrow|明天/i.test(relative) ? 1 : relative === "后天" ? 2 : 0));
    day = toIsoDate(d);
  }
  if (explicit.length) {
    const [, y, m, d] = explicit[0];
    day = y + "-" + pad(+m) + "-" + pad(+d);
  }
  // Expand compact ranges only when both hours unambiguously share a period.
  const normalized = title.replace(/(?<![\d:-])(\d{1,2})(:\d\d)?\s*[-–—]\s*(\d{1,2})(:\d\d)?\s*([ap]m)\b/gi,
    (_, start, m1, end, m2, period) => start + (m1 ?? "") + period + "-" + end + (m2 ?? "") + period);
  const times = [...normalized.matchAll(/(?<![\d:])(上午|下午|晚上|中午|早上)?\s*(\d{1,2})(?::([0-5]\d)|[点时](半|[0-5]\d)?分?|(?=\s*[ap]m\b))\s*([ap]m\b)?(?!\d)/gi)];
  if (!times.length) return;
  const first = time(times[0]);
  const ambiguous = (): TransferRow => ({ id, values: { title }, disabled: true, warning: "Check the date or time in Todos" });
  const weekday = title.match(/\b(sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday)?\b/i)?.[1];
  const chineseDay = title.match(/(?:星期|周)([日天一二三四五六])/)?.[1];
  const expected = weekday ? ["sun","mon","tue","wed","thu","fri","sat"].indexOf(weekday.toLowerCase())
    : chineseDay ? "日一二三四五六".indexOf(chineseDay.replace("天","日")) : undefined;
  if (expected !== undefined && new Date(day + "T12:00").getDay() !== expected) return ambiguous();
  if (!first || !validDate(day) || (dueDate && day !== dueDate) || explicit.length > 1 ||
      (relative && explicit.length) || times.length > 2 || /\b(?:UTC|GMT|[PECM][DS]?T|[ECA]EST|CET|BST|IST|JST|HKT|SGT|or)\b|北京时间|或者/i.test(title)) return ambiguous();
  if (times.length === 1 && (
      /^\s*(?:[-–—~]|to\b|至|到)\s*\d/i.test(normalized.slice(times[0].index! + times[0][0].length)) ||
      /(?:^|\s)\d{1,2}\s*(?:[-–—~]|to|至|到)\s*$/i.test(normalized.slice(0, times[0].index!)))) return ambiguous();
  const start = day + "T" + first;
  const duration = title.match(/\bfor\s+(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b|(\d+(?:\.\d+)?)\s*(小时|分钟)/i);
  const minutes = duration ? Number(duration[1] || duration[3]) * (/^h|小时/i.test(duration[2] || duration[4]) ? 60 : 1) : 60;
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > 1440) return ambiguous();
  if (duration && /^\s*(?:and\s+)?\d+\s*(?:m(?:in(?:ute)?s?)?\b|分钟)/i.test(title.slice(duration.index! + duration[0].length)))
    return ambiguous();
  let end = new Date(Date.parse(start + "Z") + minutes * 60000).toISOString().slice(0, 16);
  if (times.length === 2) {
    const between = normalized.slice(times[0].index! + times[0][0].length, times[1].index!).trim();
    const last = time(times[1], times[0][1]);
    if (!last || !/^(-|–|—|to|到|至|~)$/i.test(between) || last <= first) return ambiguous();
    end = day + "T" + last;
  }
  const offset = reminder ? String((Date.parse(start + "Z") - Date.parse(reminder + "Z")) / 60000) : "";
  const supported = ["", "0", "5", "10", "15", "30", "60", "1440"].includes(offset);
  // Todos clamps month-end repeats to the last day. Calendar skips missing dates.
  const monthEnd = repeat === "monthly" && Number((task.anchorDate || day).slice(8)) > 28;
  const leapDay = repeat === "yearly" && (task.anchorDate || day).endsWith("-02-29");
  const warnings = [repeat === "weekdays" && "Weekday repeat saved as text",
    (monthEnd || leapDay) && "Calendar skips missing dates. Check the repeat schedule",
    !supported && "Reminder saved as text"].filter(Boolean);
  const notes = [task.notes, "Group: " + group, task.priority !== "none" && "Priority: " + task.priority,
    task.tags.length && "Tags: " + task.tags.join(", "), reminder && "Original reminder: " + reminder,
    repeat !== "never" && "Original repeat: " + repeat,
    ...task.subtasks.map(s => (s.completed ? "[x] " : "[ ] ") + s.title)].filter(Boolean).join("\n");
  return { id, values: { title, start, end, repeat: repeat === "weekdays" ? "never" : repeat, reminder: supported ? offset : "" },
    privateValues: { notes }, unchecked: !!warnings.length, warning: warnings.join(" · ") || undefined };
}

export const transfer: TransferHandler = (request, before) => {
  if (!before) {
    if (request.phase !== "scan") throw Error("Missing source");
    return { rows: [] };
  }
  const data = decodeTodos(before);
  if (request.phase === "scan") {
    const from = Number(request.cursor ?? 0);
    if (!Number.isSafeInteger(from) || from < 0) throw Error("Invalid cursor");
    const page = data.todos.slice(from, from + 100);
    const groups = new Map(data.lists.map(l => [l.id, l.name]));
    const rows = page.flatMap(t => proposal(t, groups.get(t.listId)!) ?? []);
    return { rows, skipped: page.length - rows.length, nextCursor: from + 100 < data.todos.length ? String(from + 100) : undefined };
  }
  if (request.phase !== "remove") throw Error("Invalid phase");
  const ids = new Set(request.rows.map(r => r.id));
  const selected = data.todos.filter(t => ids.has(t.id));
  if (!ids.size || selected.length !== ids.size || selected.some(t => t.completed)) throw Error("Stale selection");
  data.todos = data.todos.filter(t => !ids.has(t.id));
  return { after: JSON.stringify(snapshot(data)), affectedIds: [...ids] };
};
