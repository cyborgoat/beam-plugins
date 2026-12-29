import assert from "node:assert/strict";
import test from "node:test";
import { proposal, transfer } from "./src/transfer.ts";
import { transfer as calendar } from "../calendar/src/transfer.ts";

const task = { id: "a", title: "Team sync 3 PM", dueDate: "2030-05-14", notes: "Bring laptop", repeat: "never",
  priority: "high", reminder: "2030-05-14T14:45", tags: ["Q2"], subtasks: [{id:"step", title:"Prepare", completed:true}], listId: "work" };

test("only dated scheduled events qualify, with explicit ranges or one hour", () => {
  const event = proposal(task, "Work");
  assert.equal(event.values.start, "2030-05-14T15:00");
  assert.equal(event.values.end, "2030-05-14T16:00");
  assert.equal(event.values.reminder, "15");
  for (const title of ["Submit slides by 3 PM", "Dentist appointment", "Schedule a call 15:00", "03:00"]) {
    assert.equal(proposal({...task, title}, "Work"), undefined);
  }
  assert.equal(proposal({...task, completed:true}, "Work"), undefined);
  assert.equal(proposal({...task, dueDate:""}, "Work").disabled, true);
  assert.equal(proposal({...task, title:"会议 下午3点到4点半"}, "Work").values.end, "2030-05-14T16:30");
  assert.equal(proposal({...task, title:"Sync 3–4:30pm"}, "Work").values.end, "2030-05-14T16:30");
  assert.equal(proposal({...task, title:"Sync 3–4:30pm"}, "Work").values.start, "2030-05-14T15:00");
  assert.equal(proposal({...task, title:"Call Monday 15:00"}, "Work").disabled, true);
  assert.equal(proposal({...task, title:"Dinner 23:30"}, "Work").values.end, "2030-05-15T00:30");
  assert.equal(proposal({...task, title:"Interview 11:00–11:30"}, "Work").values.end, "2030-05-14T11:30");
});

test("paged scan, selected move, edited event, duplicate protection and reminders", async () => {
  const before = JSON.stringify({ lists:[{id:"work",name:"Work"}],defaultListId:"work",
    todos:Array.from({length:101}, (_,n)=>({...task,id:String(n)})) });
  const first = await transfer({phase:"scan"},before);
  assert.equal(first.nextCursor,"100");
  const [row] = (await transfer({phase:"scan",cursor:first.nextCursor},before)).rows;
  const preview = await calendar({phase:"preview", rows:[row]}, null);
  const selected = {...preview.rows[0], values:{...preview.rows[0].values,...row.privateValues,title:"Edited"}};
  const dest = await calendar({phase:"create",rows:[selected]},null);
  const saved = JSON.parse(dest.after);
  assert.equal(saved.events[0].title,"Edited");
  assert.match(saved.events[0].notes,/Bring laptop[\s\S]*Group: Work[\s\S]*Prepare/);
  assert.equal(saved.$beamReminders[0].at,task.reminder);
  assert.equal((await calendar({phase:"preview",rows:[row]},dest.after)).rows[0].disabled,true);
  const left = JSON.parse((await transfer({phase:"remove",rows:[selected]},before)).after);
  assert.equal(left.todos.length,100);
  assert.equal(left.$beamReminders.length,100);
  assert.equal(left.todos.some(t=>t.id===row.id),false);
});

test("ambiguous times and month-end repeat differences need review", () => {
  for (const title of ["Call 3 PM PT", "Meeting 15:00 CET", "Call 3pm for 1 hour 30 minutes"]) {
    assert.equal(proposal({ ...task, title }, "Work").disabled, true, title);
  }
  for (const title of ["Meeting 3 PM for 1.5 hours", "会议 下午3点 1.5小时"]) {
    assert.equal(proposal({ ...task, title }, "Work").values.end, "2030-05-14T16:30");
  }
  for (const [repeat, dueDate, anchorDate] of [
    ["monthly", "2030-02-28", "2030-01-31"], ["yearly", "2028-02-29", "2028-02-29"],
  ]) {
    const row = proposal({ ...task, dueDate, repeat, anchorDate, reminder: "" }, "Work");
    assert.equal(row.unchecked, true);
    assert.match(row.warning, /skips missing dates/);
  }
});

test("transfer review flags both sides of nested overlaps, excluding duplicates and adjacent times", async () => {
  const rows = ["Call 4pm", "Lunch 12–4pm", "Interview 1pm", "Sync 2pm", "Sync 2pm"].map(
    (title, i) => proposal({ ...task, id: String(i), title, reminder: "" }, "Work"),
  );
  const preview = await calendar({ phase: "preview", rows }, null);
  assert.deepEqual(preview.rows.map(r => r.id), rows.map(r => r.id));
  assert.equal(preview.rows[0].warning, undefined);
  for (const r of preview.rows.slice(1, 4)) assert.match(r.warning, /another proposed event/);
  assert.equal(preview.rows[4].disabled, true);
  const revised = await calendar({ phase: "preview", rows: [rows[2], rows[3]] }, null);
  assert.ok(revised.rows.every(r => !r.warning));
});
