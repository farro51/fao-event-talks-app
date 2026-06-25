import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache
cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION = 300 # 5 minutes cache

def fetch_and_parse_feed(force_refresh=False):
    now = time.time()
    if not force_refresh and cache["data"] and (now - cache["last_fetched"] < CACHE_DURATION):
        return cache["data"]
    
    try:
        # Create a Request with a common User-Agent header
        req = urllib.request.Request(
            FEED_URL,
            headers={
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            xml_data = response.read()
        
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            entry_id = entry.find('atom:id', ns)
            updated = entry.find('atom:updated', ns)
            link = entry.find("atom:link[@rel='alternate']", ns)
            content_elem = entry.find('atom:content', ns)
            
            title_text = title.text if title is not None else ""
            id_text = entry_id.text if entry_id is not None else ""
            updated_text = updated.text if updated is not None else ""
            link_url = link.get('href') if link is not None else ""
            content_html = content_elem.text if content_elem is not None else ""
            
            entries.append({
                'date': title_text,
                'id': id_text,
                'updated': updated_text,
                'link': link_url,
                'content': content_html
            })
            
        result = {
            "success": True,
            "entries": entries,
            "count": len(entries),
            "cached": False,
            "fetched_at": now
        }
        cache["data"] = result
        cache["last_fetched"] = now
        return result
    except Exception as e:
        # If fetch fails but we have cached data, return the cached data with a warning
        if cache["data"]:
            stale_data = cache["data"].copy()
            stale_data["warning"] = f"Failed to fetch fresh data: {str(e)}. Showing cached version."
            stale_data["cached"] = True
            return stale_data
            
        return {
            "success": False,
            "error": str(e),
            "fetched_at": now
        }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    result = fetch_and_parse_feed(force_refresh=force_refresh)
    
    if result["success"]:
        return jsonify(result)
    else:
        return jsonify(result), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
