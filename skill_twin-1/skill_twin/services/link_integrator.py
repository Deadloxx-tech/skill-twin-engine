import requests
import re
from typing import Dict, Optional

class LinkIntegratorService:
    """
    Handles fetching data from external profile links like GitHub.
    """

    def fetch_github_data(self, github_url: str) -> Optional[Dict]:
        """
        Fetches repository data and top languages using the GitHub REST API.
        Example URL: https://github.com/username
        """
        if not github_url or "github.com" not in github_url:
            return None

        # Extract username from URL
        match = re.search(r"github\.com/([^/]+)/?", github_url)
        if not match:
            return None
        
        username = match.group(1)
        api_url = f"https://api.github.com/users/{username}/repos?sort=updated&per_page=30"

        try:
            response = requests.get(api_url, timeout=10)
            if response.status_code == 200:
                repos = response.json()
                return {
                    "username": username,
                    "repos": repos
                }
            else:
                print(f"GitHub API Error: {response.status_code} - {response.text}")
                return None
        except Exception as e:
            print(f"Error fetching GitHub data: {e}")
            return None

link_integrator = LinkIntegratorService()
