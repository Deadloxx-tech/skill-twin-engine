import os
import pickle
from sklearn.metrics.pairwise import cosine_similarity

# Load model
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(BASE_DIR, "skill_twin_model.pkl")

with open(MODEL_PATH, "rb") as f:
    data = pickle.load(f)

df = data["df"]
vectorizer = data["vectorizer"]
skill_vectors = data["skill_vectors"]

print("Model loaded from PKL:", df.shape)


def calculate_skill_match(job_title, student_skills):
    job_title = job_title.lower()

    job_row = df[df["Job Title"].str.lower().str.contains(job_title)]
    if job_row.empty:
        return None

    job_index = job_row.index[0]
    job_vector = skill_vectors[job_index]

    student_vector = vectorizer.transform([student_skills.lower()])
    score = cosine_similarity(student_vector, job_vector)[0][0]

    return round(score * 100, 2)


def get_skill_gap(job_title, student_skills):
    job_title = job_title.lower()

    job_row = df[df["Job Title"].str.lower().str.contains(job_title)]
    if job_row.empty:
        return []

    job_skills = set(job_row.iloc[0]["skills"].split(","))
    student_skills = set(student_skills.lower().split(","))

    job_skills = {s.strip() for s in job_skills}
    student_skills = {s.strip() for s in student_skills}

    return sorted(list(job_skills - student_skills))
