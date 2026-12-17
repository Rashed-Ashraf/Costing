# Smart BOM Pricer & Quotation Generator

An automated, full-stack web application designed for electrical switchgear suppliers, distributors, and engineering contractors to:
1. Ingest manufacturer PDF/CSV price lists (e.g., ABB Low Voltage Switchgear).
2. Input client requirements (Bill of Quantities) via dynamic spreadsheet or Excel upload.
3. Automatically search and fuzzy-match products based on domain-specific electrical specs (Amperes, Poles, Breaking Capacity kA, and Model Codes).
4. Compute tiered discounts, unit costs, and row totals with manual override support.
5. Generate pixel-perfect, formula-driven Excel quotations preserving existing client template formatting, borders, and styles using `exceljs`.

---

## ⚡ Key Features

### 1. Catalog Ingestion (PDF / CSV / XLSX / JSON)
- **PDF Parser**: Heuristic extraction of product models, order codes, descriptions, ratings, and list prices from manufacturer price books.
- **CSV & Excel Support**: Instant upload of tabular price lists with flexible column auto-detection.
- **Pre-Loaded Official Catalog**: 40+ authentic ABB switchgear products (Formula A1/A2 MCCBs, Tmax XT, S200 MCBs, OT Switch Disconnectors, AX/AF Contactors, OVR Surge Arresters).
- **Manual Product Entry**: Add or update products directly within the UI.

### 2. Client Requirements Input (Dynamic Spreadsheet Grid)
- **Hands-on Grid**: Edit columns (`DESCRIPTION`, `RATING`, `BRAND`, `DIS %`, `QTY`).
- **Excel/CSV Upload**: Import client RFQ inquiry sheets with one click.
- **Bulk Discount Adjuster**: Apply a company discount (e.g., 40%) across all items at once.
- **Pre-Loaded Sample Inquiry**: 10 real-world electrical contractor inquiry lines.

### 3. Smart Matching & Pricing Engine
- **Domain Heuristics**: Extracts and matches critical electrical parameters:
  - **Ampere ratings** (e.g., "80 Amps", "80A", "80-800" $\rightarrow$ 80A)
  - **Pole configurations** (Triple Pole, 3P, 1P, 4P, 2P)
  - **Breaking capacity** (25kA, 36kA, 50kA, 6kA)
  - **Model families** (A1C, A1N, XT1N, S201, OT160, AF16, OVR)
- **Fuzzy Search Integration**: Weighted fuzzy matching via `fuse.js` over descriptions and model codes.
- **Confidence Scoring**: Categorizes matches into `EXACT` (90%+), `HIGH` (75-89%), `MEDIUM`, `LOW`, or `UNMATCHED`.
- **Candidate Alternative Picker**: Click "Alternatives" on any row to choose from top suggestions or live-search the whole catalog.
- **Manual Price & Model Override**: Highlighted unmatched items allow inline price entry or custom part number assignment.
- **Mathematical Formulations**:
  $$\text{Unit Cost} = \text{List Price} \times \left(1 - \frac{\text{Discount}}{100}\right)$$
  $$\text{Row Total} = \text{Unit Cost} \times \text{Qty}$$
  $$\text{Grand Total} = \sum \text{Row Total}$$

### 4. Excel Template Generator (`exceljs`)
- **Template Preservation**: Upload any client-provided quotation Excel file (`.xlsx`). `exceljs` reads the template, detects header rows, replicates exact cell fonts, background fills, borders, number formatting (`#,##0.00`, `0.0%`), and merged cells.
- **Formula-Driven**: Writes active Excel formulas for Row Total (`=ROUND(QTY*RATE, 2)`) and Grand Total (`=SUM(...)`).
- **Built-in Pro Corporate Format**: If no custom template is provided, generates a styled corporate quotation complete with company headers, quotation metadata, zebra stripes, and commercial Terms & Conditions.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ (tested on Node v24)
- npm

### Installation
Dependencies are already installed. If needed:
```bash
npm install
```

### Running the Application

To start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

To run the production build:
```bash
npm run build
npm start
```

---

## 📁 Sample Files Included

Located in the `public/samples/` directory for immediate 1-click testing:
1. `ABB-Low-Voltage-Catalog.csv`: Authentic catalog with 40+ switchgear items.
2. `Client-Inquiry-BOM.xlsx`: Sample client RFQ with 10 electrical items.
3. `Quotation-Template-Sample.xlsx`: Pre-styled client quotation template with headers, borders, and placeholders.

---

## 🛠️ Tech Stack
- **Framework**: Next.js 14 (App Router, TypeScript)
- **UI & Styling**: Tailwind CSS, Lucide Icons
- **Excel Processing**: `exceljs` (style-preserving engine) & `xlsx`
- **Fuzzy Search**: `fuse.js` + Custom Electrical Domain Matcher
- **PDF Extraction**: `pdf-parse`
