def learning_intensity(cgpa):
    if cgpa >= 8.5:
        return "Fast-track Advanced"
    elif cgpa >= 7:
        return "Standard Learning Path"
    else:
        return "Foundation Path"


COURSE_MAP = {
    "python": {"course": "Python for Everybody Specialization", "link": "https://www.coursera.org/specializations/python"},
    "java": {"course": "Java Programming and Software Engineering Fundamentals", "link": "https://www.coursera.org/specializations/java-programming"},
    "sql": {"course": "SQL for Data Science", "link": "https://www.coursera.org/learn/sql-for-data-science"},
    "html": {"course": "Introduction to HTML5", "link": "https://www.coursera.org/learn/html"},
    "css": {"course": "Introduction to CSS3", "link": "https://www.coursera.org/learn/introcss"},
    "javascript": {"course": "JavaScript Algorithms and Data Structures", "link": "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures/"},
    "react": {"course": "React - The Complete Guide", "link": "https://www.udemy.com/course/react-the-complete-guide-incl-redux/"},
    "node": {"course": "The Complete Node.js Developer Course", "link": "https://www.udemy.com/course/the-complete-nodejs-developer-course-2/"},
    "flask": {"course": "Flask Web Development with Python", "link": "https://www.youtube.com/playlist?list=PL-osiE80TeTs4UjLw5MM6OjgkjFeUxCYH"},
    "django": {"course": "Django for Beginners", "link": "https://djangoforbeginners.com/"},
    "docker": {"course": "Docker Tutorial for Beginners", "link": "https://www.youtube.com/watch?v=pTFZFxd4hOI"},
    "aws": {"course": "AWS Cloud Practitioner Essentials", "link": "https://explore.skillbuilder.aws/learn/course/external/view/elearning/134/aws-cloud-practitioner-essentials"},
    "git": {"course": "Version Control with Git", "link": "https://www.coursera.org/learn/version-control-with-git"},
    "machine learning": {"course": "Machine Learning Specialization", "link": "https://www.coursera.org/specializations/machine-learning-introduction"},
    "deep learning": {"course": "Deep Learning Specialization", "link": "https://www.coursera.org/specializations/deep-learning"},
    "nlp": {"course": "Natural Language Processing Specialization", "link": "https://www.coursera.org/specializations/natural-language-processing"},
}

def generate_roadmap(bridge_skills, cgpa):
    intensity = learning_intensity(cgpa)
    roadmap = []

    for skill in bridge_skills:
        skill_lower = skill.lower()
        course_info = COURSE_MAP.get(skill_lower, {
            "course": f"Self-paced learning for {skill}",
            "link": f"https://www.google.com/search?q=best+courses+to+learn+{skill.replace(' ', '+')}"
        })
        
        roadmap.append({
            "skill": skill,
            "course": course_info["course"],
            "intensity": intensity,
            "duration": "4-6 weeks",
            "link": course_info["link"]
        })

    return roadmap
