def learning_intensity(cgpa):
    if cgpa >= 8.5:
        return "Fast-track Advanced"
    elif cgpa >= 7:
        return "Standard Learning Path"
    else:
        return "Foundation Path"


COURSE_MAP = {
    "nlp": "NLP with Python – Coursera",
    "cloud": "AWS Cloud Practitioner",
    "docker": "Docker Essentials",
    "deep learning": "Deep Learning – Andrew Ng",
    "sql": "SQL for Data Analysis"
}

def generate_roadmap(bridge_skills, cgpa):
    intensity = learning_intensity(cgpa)
    roadmap = {}

    for skill in bridge_skills:
        roadmap[skill] = {
            "course": COURSE_MAP.get(skill, "Self-paced learning"),
            "intensity": intensity
        }

    return roadmap
