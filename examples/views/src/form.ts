import { defineCommand } from "@x21labs/beam-plugin-sdk";

type State = { title: string; genre: string; favorite: string; error: string; notice: string };

export const form = defineCommand<State>({
  init: () => ({ title: "", genre: "Adventure", favorite: "No", error: "", notice: "" }),
  render(state) {
    return {
      canGoBack: false,
      kind: "form",
      title: "Add a book",
      fields: [
        { kind: "text", id: "title", label: "Title", value: state.title, autoFocus: true },
        { kind: "select", id: "genre", label: "Genre", value: state.genre,
          options: ["Adventure", "Classics"].map(value => ({ value, label: value })) },
        { kind: "select", id: "favorite", label: "Favorite", style: "segmented",
          value: state.favorite, options: ["No", "Yes"].map(value => ({ value, label: value })) },
      ],
      errors: state.error ? { title: state.error } : undefined,
      notice: state.notice,
      submitLabel: "Preview",
      submitActionId: "preview",
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "pop") return ctx.popToRoot();
    if (event.type === "form_change") {
      return { ...state, [event.fieldId]: event.value, error: "", notice: "" };
    }
    if (event.type === "form_submit" && event.actionId === "preview") {
      const title = state.title.trim();
      if (!title) return { ...state, error: "Enter a book title." };
      const star = state.favorite === "Yes" ? "★ " : "";
      return { ...state, notice: star + title + " · " + state.genre };
    }
  },
});
