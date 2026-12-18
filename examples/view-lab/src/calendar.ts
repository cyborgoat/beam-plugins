import { defineCommand } from "@x21labs/beam-plugin-sdk";
import { handleItem, item, unavailable } from "./shared";

// Use local dates so the selected day agrees with the user's calendar near midnight.
function localDate(day: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return [day.getFullYear(), pad(day.getMonth() + 1), pad(day.getDate())].join("-");
}

export const calendar = defineCommand<{ date: string; today: string }>({
  init() {
    const today = localDate(new Date());
    return { date: today, today };
  },
  render({ date, today }, ctx) {
    if (!ctx.capabilities.includes("calendar")) return unavailable("Calendar");
    return {
      kind: "calendar",
      title: "Sample agenda",
      date,
      events: [
        { ...item("Planning"), date: today, time: "09:00" },
        { ...item("Review"), date: today, time: "10:30" },
        { ...item("Lunch"), date: today, time: "12:00" },
      ],
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "date_change") state.date = event.value;
    return handleItem(event, ctx);
  },
});
