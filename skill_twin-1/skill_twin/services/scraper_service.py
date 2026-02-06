import random
from typing import List, Dict

class ScraperService:
    """
    Simulates scraping job data from platforms like LinkedIn and Naukri.
    In a real-world scenario, this would use libraries like Selenium or official APIs.
    For this hackathon/demo, we return realistic mock data to demonstrate the concept.
    """

    def __init__(self):
        self.mock_skills_db = {
            "developer": ["Python", "Java", "SQL", "Git", "Docker", "AWS", "React", "Node.js"],
            "data scientist": ["Python", "Pandas", "Scikit-Learn", "TensorFlow", "SQL", "Statistics", "Tableau"],
            "product manager": ["Agile", "JIRA", "Communication", "Product Strategy", "User Research", "Roadmapping"],
            "designer": ["Figma", "Adobe XD", "UI/UX", "Prototyping", "Wireframing", "User Testing"]
        }

    def fetch_jobs(self, role: str, location: str = "India") -> List[Dict]:
        """
        Simulates fetching jobs for a given role and location.
        """
        role_lower = role.lower()
        base_skills = []
        
        # Find relevant base skills or default to generic
        for key, skills in self.mock_skills_db.items():
            if key in role_lower:
                base_skills = skills
                break
        
        if not base_skills:
            base_skills = ["Communication", "Teamwork", "Problem Solving", "Excel"]

        jobs = []
        platforms = ["LinkedIn", "Naukri", "Indeed"]
        
        # Generate 5-8 random job listings
        num_jobs = random.randint(5, 8)
        
        for i in range(num_jobs):
            # distinct subset of skills for each job to make it realistic
            job_skills = random.sample(base_skills, k=min(len(base_skills), random.randint(3, 6)))
            
            jobs.append({
                "id": f"job_{i}",
                "title": f"{role.title()} - {random.choice(['Senior', 'Junior', 'Lead', 'Intern'])}",
                "company": f"Tech Company {i+1}",
                "location": location,
                "platform": random.choice(platforms),
                "url": "#", # Placeholder URL
                "description": f"We are looking for a {role}...",
                "required_skills": job_skills
            })
            
        return jobs

    def analyze_skill_gap(self, user_skills: str, jobs: List[Dict]) -> List[Dict]:
        """
        Analyzes the gap between user skills and the aggregated skills from the fetched jobs.
        Returns missing skills sorted by frequency/importance.
        """
        if not user_skills:
            user_skill_set = set()
        else:
            user_skill_set = set(s.strip().lower() for s in user_skills.split(","))
            
        skill_counts = {}
        
        for job in jobs:
            for skill in job["required_skills"]:
                skill_norm = skill.strip().lower()
                if skill_norm not in user_skill_set:
                    if skill_norm in skill_counts:
                        skill_counts[skill_norm]["count"] += 1
                    else:
                        skill_counts[skill_norm] = {
                            "name": skill, # Keep original casing for display
                            "count": 1
                        }
        
        # Convert to list and sort
        missing_skills = list(skill_counts.values())
        missing_skills.sort(key=lambda x: x["count"], reverse=True)
        
        return missing_skills

scraper_service = ScraperService()
