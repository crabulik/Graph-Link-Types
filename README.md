# Graph Link Types for Obsidian

## Summary
The fork of the original repo https://github.com/natefrisch01/Graph-Link-Types with attempt to adopt it for my usecases.

## Sample Vault Display
![GraphLinkTypeDemo](https://github.com/natefrisch01/Graph-Link-Types/assets/44580969/2c45b1b8-00da-44ea-8c93-9a93d0b03fba)


## Usage

To use the Graph Link Types plugin, ensure the [Dataview](https://blacksmithgu.github.io/obsidian-dataview/) plugin is installed in Obsidian. Then, simply add metadata with internal links to your notes using Dataview's syntax. Graph Link Types will render these links as text in the graph view.

In your note, add metadata like this:

```markdown
---
related: [[Research Document]]
---
```

Or inline:

```markdown
related:: [[Research Document]]
```

GraphLinkTypes will display "related" on the link in the graph view.

### Node Labels

If a note contains a `graph_label` property, Graph Link Types will use that value for the node label in the graph. If `graph_label` is not present, the original Obsidian node label is preserved.

Example:

```markdown
---
graph_label: ABC Gold Aggregate
uses_dimension:
  - "[DimNomenclature](Dimensions/DimSku)"
---
```

In the graph view, this note's node will be rendered as `ABC Gold Aggregate`.

## Features
- Dynamically rendered link types in Obsidian's graph view.
- Custom text display for each link based on metadata.
- Optional node label override using the `graph_label` property.
- Efficient updating and rendering using PIXI.js.


## Creating a GitHub Release

1. **Build & sync version files**
   ```bash
   npm run build
   npm version <new-version>
   ```

2. **Commit & tag**
   ```bash
   git add manifest.json versions.json package.json package-lock.json
   git commit -m "Release <new-version>"
   git tag <new-version>
   git push origin master --tags
   ```

3. **Create GitHub release**
   ```bash
   gh repo set-default <your-github-username>/Graph-Link-Types
   gh release create <new-version> \
     --title "v<new-version>" \
     --notes "Your release notes here"
   ```

4. **Upload plugin assets** (required for BRAT installation)
   ```bash
   gh release upload <new-version> main.js manifest.json styles.css
   ```

> `npm version` automatically syncs `manifest.json` and `versions.json` via the `version-bump.mjs` script.

## Development and Contributions
Interested in contributing to the development of Graph Link Types? Check out the [Obsidian Sample Plugin](https://github.com/obsidianmd/obsidian-sample-plugin) for guidelines on how to develop a custom plugin for Obsidian.

## Milestone Goals
Stay updated with our progress and future plans by checking our [Milestone Goals](https://github.com/natefrisch01/Graph-Link-Types/milestones).
