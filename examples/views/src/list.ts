import { defineCommand } from "@x21labs/beam-plugin-sdk";

const books = [
  { id: "island", title: "Treasure Island", genre: "Adventure" },
  { id: "journey", title: "Journey to the Center of the Earth", genre: "Adventure" },
  { id: "garden", title: "The Secret Garden", genre: "Classics" },
];
const genres = ["Adventure", "Classics"];
type State = { query: string; genre: string; saved: string[] };

export const list = defineCommand<State>({
  init: () => ({ query: "", genre: "All", saved: [] }),
  render({ query, genre, saved }) {
    const matches = books.filter(book =>
      (genre === "All" || genre === book.genre) &&
      book.title.toLowerCase().includes(query.trim().toLowerCase())
    );
    return {
      canGoBack: false,
      kind: "list",
      title: "Reading list",
      searchPlaceholder: "Find a book",
      searchValue: query,
      filter: {
        id: "genre", label: "Genre", value: genre,
        groups: [{ options: ["All", ...genres].map(value => ({ value, label: value })) }],
      },
      sections: genres.map(group => ({
        id: group,
        title: group,
        items: matches.filter(book => book.genre === group).map(book => ({
          id: book.id,
          title: book.title,
          meta: saved.includes(book.id) ? "Saved" : "",
          primaryAction: { id: "save", label: saved.includes(book.id) ? "Unsave" : "Save" },
        })),
      })).filter(section => section.items.length > 0),
      emptyState: { title: "No matching books", description: "Try another title or genre." },
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "pop") return ctx.popToRoot();
    if (event.type === "search_change") return { ...state, query: event.value };
    if (event.type === "filter_change") return { ...state, genre: event.value };
    if (event.type === "action" && event.actionId === "save" && event.itemId) {
      // Beam supplies the selected row's stable ID, even after filtering.
      const id = event.itemId;
      const saved = state.saved.includes(id)
        ? state.saved.filter(value => value !== id)
        : [...state.saved, id];
      return { ...state, saved };
    }
  },
});
