# BigQuery Release Radar 📡

A premium, interactive web dashboard to monitor, search, filter, and share Google Cloud BigQuery release updates. 

This application aggregates the official Google Cloud BigQuery release feed, parses bulk daily entries into granular update blocks, provides instant fuzzy search and category filtering, and integrates a custom Twitter/X composer with automated link truncation and character limit safeguards.

---

## 🚀 Key Features

*   **Granular Update Splitting**: Automatically parses combined daily release logs into standalone cards (separating *Features*, *Changes*, *Announcements*, and *Issues*).
*   **Real-time Filter & Search**: Instantly filter updates by type or search through releases with live, client-side keyword matches.
*   **Twitter/X Composer Integration**: Share individual updates in one click. The dashboard draft-composer auto-truncates text and calculates character counts dynamically (with special rules for URLs and hashtags) to fit perfectly within the 280-character Twitter/X limit.
*   **Adaptive Backend Caching**: Uses a 5-minute memory cache to prevent rate-limiting from Google's RSS servers. Automatically falls back to stale cached data if the feed server goes offline.
*   **Sleek Dark UI**: Built with a responsive, glassmorphic dark-theme dashboard design utilizing Google Fonts (`Inter` & `Outfit`) and pure Vanilla CSS.

---

## 📁 File Structure

```text
bg-releases-notes/
├── app.py                  # Flask backend server, caching, and XML parser
├── templates/
│   └── index.html          # Main HTML structure & tweet modal elements
├── static/
│   ├── css/
│   │   └── style.css       # Premium CSS design, grids, badges, and animations
│   └── js/
│       └── app.js          # Client-side routing, HTML parser, and Twitter handler
├── .gitignore              # Ignored files (virtual envs, cache, OS files)
└── README.md               # Project documentation (this file)
```

---

## 🛠️ Local Installation & Setup

Ensure you have **Python 3.9+** installed on your system.

### 1. Clone or Open the Directory
```bash
cd /Users/federico/Documents/personal/cursos/google-vibe-coding/agy-cli-projects/bg-releases-notes
```

### 2. Set Up a Virtual Environment
```bash
# Create the virtual environment
python3 -m venv venv

# Activate the virtual environment (macOS/Linux)
source venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install flask
```

### 4. Start the Application
```bash
python3 app.py
```
By default, the server will start in debug mode at **[http://127.0.0.1:5000](http://127.0.0.1:5000)**.

---

## ⚙️ Technical Details

### Backend (Flask Engine)
The backend ([app.py](app.py)) queries the BigQuery release feed at:
`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`

It spoof-agents the request with a browser header to bypass security blocking, reads it with `xml.etree.ElementTree`, and maps XML tags into clean JSON.

### Frontend (Splitting Logic)
Google lists all updates on the same day under a single RSS entry. The frontend JS parser ([static/js/app.js](static/js/app.js)) automatically reads the entry HTML and divides it by sub-headings (`<h3>` / `<h4>`), generating distinct, filterable cards in the UI:

```javascript
// Example splitting logic in app.js:
if (tagName === 'h3' || tagName === 'h4') {
    // Splits features and announcements into individual components
}
```

---

## 📄 License
This project is open-source and available under the MIT License.
