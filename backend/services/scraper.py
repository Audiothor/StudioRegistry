from typing import List, Dict

class ScraperService:
    @staticmethod
    def search_photos(query: str, max_results: int = 10) -> List[Dict]:
        try:
            from ddgs import DDGS
            results = []
            search_query = query
            with DDGS() as ddgs:
                ddgs_images = ddgs.images(search_query, max_results=max_results)
                for item in ddgs_images:
                    results.append({
                        "title": item.get("title", ""),
                        "image_url": item.get("image", ""),
                        "thumbnail": item.get("thumbnail", item.get("image", "")),
                        "source": item.get("url", "")
                    })
            return results
        except Exception as e:
            print(f"Error searching photos: {e}")
            return []

    @staticmethod
    def search_manuals(query: str, max_results: int = 5) -> List[Dict]:
        try:
            from ddgs import DDGS
            search_query = f"{query} manual OR notice filetype:pdf"
            results = []
            with DDGS() as ddgs:
                ddgs_text = ddgs.text(search_query, max_results=max_results)
                for item in ddgs_text:
                    results.append({
                        "title": item.get("title", ""),
                        "url": item.get("href", ""),
                        "body": item.get("body", "")
                    })
            return results
        except Exception as e:
            print(f"Error searching manuals: {e}")
            return []
