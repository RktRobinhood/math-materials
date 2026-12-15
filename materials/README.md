# Publish Math Materials

- **Handout:** `materials/Extended Essay/Planning a research question.pdf`
- **Standalone activity:** `materials/Activities/Graph practice.html`
- **Interactive lesson with assets:** `materials/Activities/Graph lab/index.html`

The name becomes the card title. A lesson folder can include an optional `material.json`:

```json
{
  "title": "Graph lab",
  "description": "Explore what changes when you translate a function.",
  "type": "Interactive activity",
  "order": 10
}
```

Create a new folder inside `materials` to add a section. An optional `section.json` sets its `title`, `description` and `order`. Smaller order numbers appear first. Keep any supporting files together with the HTML and use relative links.

A folder name starting with `_` or `.`, or a lesson with `"draft": true` in its metadata, is omitted from the published site. **This does not make files private.** GitHub history and the repository remain public; do not commit anything confidential.
