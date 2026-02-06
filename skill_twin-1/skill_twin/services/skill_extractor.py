from typing import List, Dict, Set

class SkillExtractorService:
    """
    Processes fetched profile data to extract technical skills.
    """

    def extract_skills_from_github(self, github_data: Dict) -> List[str]:
        """
        Analyzes GitHub repository data to identify technical skills.
        Looks at:
        1. Primary languages of repositories.
        2. Repository names and descriptions.
        3. Repository topics (if available).
        """
        if not github_data or "repos" not in github_data:
            return []

        extracted_skills: Set[str] = set()
        
        # Common tech keywords to look for in descriptions/names
        tech_keywords = {
            "flask", "django", "react", "vue", "angular", "node", "express", 
            "docker", "kubernetes", "aws", "azure", "gcp", "pytorch", "tensorflow",
            "pandas", "numpy", "scikit-learn", "sql", "mongodb", "postgresql",
            "redis", "spring", "laravel", "tailwind", "bootstrap"
        }

        for repo in github_data["repos"]:
            # 1. Add primary language
            if repo.get("language"):
                extracted_skills.add(repo["language"].lower())

            # 2. Check name and description for keywords
            content_to_scan = f"{repo.get('name', '')} {repo.get('description', '')}".lower()
            for keyword in tech_keywords:
                if keyword in content_to_scan:
                    extracted_skills.add(keyword)

            # 3. Add topics if present
            topics = repo.get("topics", [])
            for topic in topics:
                extracted_skills.add(topic.lower())

        # Clean up and normalize
        # e.g., mapping "jupyter notebook" or "python" to standard names if needed
        # For now, just return unique sorted list
        return sorted(list(extracted_skills))

skill_extractor = SkillExtractorService()
