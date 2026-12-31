export const presets = [
  { name: "Search GitHub", alias: "gh", icon: "code", url: "https://github.com/search?q={query}" },
  { name: "Search Google", alias: "g", icon: "globe", url: "https://www.google.com/search?q={query}" },
  { name: "Search YouTube", alias: "yt", icon: "music", url: "https://www.youtube.com/results?search_query={query}" },
  { name: "Search Wikipedia", alias: "wiki", icon: "book", url: "https://en.wikipedia.org/w/index.php?search={query}" },
];

export const presetOptions = [
  { value: "blank", label: "Blank Quicklink" },
  ...presets.map(({ alias, name, icon }) => ({ value: alias, label: name, icon })),
];
