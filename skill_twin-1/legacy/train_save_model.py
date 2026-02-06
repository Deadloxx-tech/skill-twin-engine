import os
import pickle
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "JobsDatasetProcessed.csv")
MODEL_PATH = os.path.join(BASE_DIR, "skill_twin_model.pkl")

# Load dataset
df = pd.read_csv(DATA_PATH)

# Train vectorizer
vectorizer = TfidfVectorizer()
skill_vectors = vectorizer.fit_transform(df["skills"])

# Save everything
with open(MODEL_PATH, "wb") as f:
    pickle.dump({
        "df": df,
        "vectorizer": vectorizer,
        "skill_vectors": skill_vectors
    }, f)

print("✅ Model saved as skill_twin_model.pkl")
