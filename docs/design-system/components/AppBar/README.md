The app bar is the guide's header: `card` with an `edge` line under it, the mark and wordmark on the left, the pages beside them.

- The wordmark is `mock-server/`: lowercase, trailing slash, mono 600, with the inline mark at 22px and `space-2` between them. The version follows in `label` type; its title attribute gives the commit.
- The **environment name** (`MOCK_ENVIRONMENT_NAME`) is a manila tab standing on the bar's bottom edge. It is the one tab on the bar. No name, no tab.
- Page links are mono 500 13px in `ink-muted`. The current page is `ink`, weight 600, on a 2px `red` rule that replaces the bar's edge under it. This is the red rule of the navigation; there is one.
- At the far end sit two ghost buttons: `Docs` with an arrow, which opens the guide in a new tab, then the theme button. Nothing else lives on the bar.
- Hovering the mark pops its tab up and draws its rules again. Changing the theme slides the new one across like a sheet of film.
- The bar is not sticky. The page head is.
- Below 720px the bar is two lines: brand, version, environment tab, docs and theme buttons on the first, `Docs` as a book icon; the page links on the second, scrolling sideways. They do not collapse into a menu. The environment tab then stands on the line between the two. Below 380px the version goes too, so the first line stays one line; the Environment page has it.

You provide: the current page and the environment name.
