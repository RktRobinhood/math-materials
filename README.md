# Math Materials

The [Math Materials site](https://rktrobinhood.github.io/math-materials/) is a library for IB Mathematics activities and Extended Essay resources. It is separate from the [Math Question Bank](https://rktrobinhood.github.io/Math-AA---Question-Bank/).

## Add a resource

1. Open [materials](materials), then pick [Extended Essay](materials/Extended%20Essay) or [Activities](materials/Activities).
2. Upload a PDF, document, slides or a standalone HTML file. For an interactive lesson with assets, upload a subfolder containing `index.html` and its images, scripts or other files.
3. Commit to `main` or merge a pull request. GitHub rebuilds the catalogue and publishes the update automatically.

Use a descriptive filename for a single file. See [the folder guide](materials/README.md) for optional descriptions or to add a new section. This repository and its site are public. Only commit material you intend to share publicly; do not upload student work, grades or private assessment materials.

## Function Lab

[Open the student activity](https://rktrobinhood.github.io/math-materials/function-lab.html) or the [teacher scanner](https://rktrobinhood.github.io/math-materials/teacher.html). The quiz and teacher scanner still keep their results in the browser, not on the site. See [Function Lab details](docs/function-lab.md) for the grading and QR notes.

For a local preview with Node 22 or newer, run `npm test`, then `npm run build` and serve `dist/` with any static server.
