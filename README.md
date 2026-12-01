# Global Vision Health

An interactive dashboard on distance vision loss across 204 countries, built as part of the MSc in Information Design & Data Visualization at Northeastern University (Vancouver). It is Part 1 of a two-part project. Part 2 is Clearsight, a webcam-based distance vision screening tool.

**Live dashboard:** https://wrahool007.github.io/clearsight_ghv/
**Live Clearsight test:** https://wrahool007.github.io/clearsight/

## What it shows

- **A globe** coloured by distance vision loss, glasses gap or myopia, by year. Click a country to select it.
- **People as dots:** one dot per million people (or five million at the largest totals), coloured by world region.
- **Country card:** the selected country's distance vision loss, the share who just need glasses, the glasses gap, and its figures for children and for 2050.
- **Seven questions:** short chart sections answering questions from "How many people around me can’t see clearly?" to "What does it cost?"
- **Comparison:** a radar chart of six need scores for two or more countries, with the largest difference called out.
- **Vision need scorecard:** six dimensions, each weighted by a slider from 0 to 10. The top three countries for those weights are shown with the biggest contributions to each score.
- **Clearsight:** a link to the screening test at the end of the page.
- **Light and dark mode**, with the choice remembered on the device.

## Files

| Path | What it is |
|---|---|
| `index.html` | The page structure |
| `css/style.css` | Layout, colours and dark mode |
| `js/app.js` | The globe, charts, scorecard and interactions |
| `data/gvh-data.js` | The dataset used by the dashboard, for 204 countries |

## Running it

**Online:** open the GitHub Pages link above.

**On your computer:** download or clone the repository and open `index.html` in Chrome or Edge. The map, the charts and the fonts load from the internet, so you need a connection. If the map does not appear, serve the folder locally instead:

```bash
python -m http.server 8000
```

Then open http://localhost:8000 in your browser.

## Data sources

- GBD 2023 Collaborative Network (2024), Global Burden of Disease Study 2023, Institute for Health Metrics and Evaluation.
- Bourne, R. R. A., et al. (2025). Effective refractive error coverage in adults. *The Lancet Global Health*, 13(8), e1396–e1405.
- Holden, B. A., et al. (2016). Global prevalence of myopia and high myopia and temporal trends from 2000 through 2050. *Ophthalmology*, 123(5), 1036–1042.
- IAPB Vision Atlas.
- United Nations, World Population Prospects 2024.
- World Bank and ITU, for internet use.

## Limitations

- **2000 population is estimated.** The dataset has no population figures for 2000, so these are scaled from the 2023 population to the 2000 world total implied by Holden et al. (2016). The dashboard labels them "est.".
- **Myopia is a regional estimate.** Every country in a region shares that region's value.
- **Access uses regional values for 12 countries** with no national estimate. The tooltips say so.
- **A percentile shows rank, not size.** A country at the 90th percentile for burden has more need than 90% of countries, not 90% of people affected.
- **Lifestyle uses internet use as a proxy** for screen time and indoor life. Across regions it tracks myopia, but that is a regional pattern, not proof about individuals.
- **This is a screening estimate, not a diagnosis or a clinical recommendation.**

## Credits

Designed and built by Rahul Kharel as part of the MSc in Information Design & Data Visualization, Northeastern University (Vancouver), Visualization Technologies I.

## Licence

MIT License

Copyright (c) 2026 Rahul Kharel

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

# Licence for data and written content

The written content of this project (the README, the documentation and the text shown on the dashboard) and the compiled dataset in `data/gvh-data.js` are licensed under the
**Creative Commons Attribution-NonCommercial 4.0 International licence (CC BY-NC 4.0)**.

Full licence text: https://creativecommons.org/licenses/by-nc/4.0/legalcode

You are free to share and adapt this material for non-commercial purposes, provided you give appropriate credit to Rahul Kharel and link to this project.

## Source data

The dataset is compiled from published sources. Their own terms apply to the data taken from them, and where those terms are stricter, they take precedence. Before reusing the data, check the terms of:

- Global Burden of Disease Study 2023 (Institute for Health Metrics and Evaluation): https://www.healthdata.org/terms-use
- Bourne et al. (2025), The Lancet Global Health
- Holden et al. (2016), Ophthalmology
- IAPB Vision Atlas
- United Nations World Population Prospects 2024
- World Bank and International Telecommunication Union (internet use)

## Software

The code in this repository (`index.html`, `css/`, `js/`) is licensed separately under the MIT License. See `LICENSE`.
