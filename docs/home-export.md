# HOME export file (format `tc-home-export`, version 1)

TC Home can save the personal HOME data to a JSON file and load it back from **Settings → Export / import data**. Reading and writing the file never touches the network or P2P, so it works offline. Its purpose is to move data between origins (for example, from TC Home to GDM World) without reading another origin's storage.

```json
{
  "format": "tc-home-export",
  "version": 1,
  "exportedAt": 1765411200000,
  "sites": [
    { "id": "a", "url": "https://example.org/", "title": "Example", "hostname": "example.org", "addedAt": 1 }
  ],
  "settings": { "theme": "dark", "backgroundUrl": "", "tileStyle": "standard", "accentColor": "" }
}
```

- `sites` uses the same shape as the `tc-home-sites` key. Array order is the tile order.
- `settings` uses the same shape as the `tc-home-settings` key. Readers must also accept the legacy `darkMode: boolean` field. In TC Home, `migrateSettings` (`src/utils/settings.ts`) handles that.
- When `backgroundUrl` starts with `mist:`, it is a reference into P2P storage and the image itself is not in the file. The importing side may be unable to show it.
- Rules for readers, as in `parseHomeExport` (`src/utils/homeExport.ts`): reject a different `format` or `version`. Ignore unknown fields. Drop sites that are not http(s). Remove duplicate URLs and keep the first (see *URL identity* below). Give a new id to a site whose id is missing or repeated. Reject a file that is missing `sites` or `settings`, so it cannot wipe existing data.
- In TC Home, an import replaces the existing data only after the user confirms. The storage keys (`tc-home-sites`, `tc-home-settings`) and the P2P sync protocol are unchanged.

## URL identity

Two `sites` entries are duplicates only when they open the same app. `normalizeUrlKey` (`src/utils/site.ts`) compares them like this:

- Ignored: the scheme (`http` / `https`), a default port, trailing slashes in the path, surrounding spaces, and letter case in the host name.
- Kept: a non-default port, letter case in the path and query, and the fragment. For example, `localhost:3000` and `localhost:4000`, `/App` and `/app`, and `#/notes` and `#/chat` are different apps.

Older TC Home versions lowercased the whole URL and dropped the port and fragment, so some different apps were merged. The current rule is strictly finer than the old one: data saved by an older version never gains duplicates, and nothing that an older version kept is dropped. Other importers, such as GDM World, should use the same rule so that a move between origins does not lose entries.
