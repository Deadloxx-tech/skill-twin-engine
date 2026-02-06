import pandas as pd

# Load syllabus
syllabus_df = pd.read_csv('Course Name,Skills & Modules Covered.csv')

def get_university_skills():
    skills = set()
    for row in syllabus_df["Skills & Modules Covered"]:
        for s in row.lower().replace(",", " ").replace("/", " ").split():
            skills.add(s.strip())
    return skills
