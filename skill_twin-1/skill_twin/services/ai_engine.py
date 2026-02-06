import os
import pickle
import pandas as pd

class AIEngine:
    def __init__(self):
        self.df = None
        self.vectorizer = None
        self.skill_vectors = None
        self.model_loaded = False

    def load_model(self):
        if self.model_loaded:
            return

        try:
            # Path to data directory: ../../data relative to this file
            base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
            model_path = os.path.join(base_dir, 'data', 'skill_twin_model.pkl')
            
            if not os.path.exists(model_path):
                print(f"Model file not found at {model_path}")
                return

            with open(model_path, "rb") as f:
                data = pickle.load(f)

            self.df = data["df"]
            self.vectorizer = data["vectorizer"]
            self.skill_vectors = data["skill_vectors"]
            self.model_loaded = True
            with open("ai_debug.log", "a") as logutils:
                logutils.write("Model loaded successfully.\n")
            print("Model loaded successfully.")
        except Exception as e:
            print(f"Error loading model: {e}")
            with open("ai_debug.log", "a") as logutils:
                logutils.write(f"Error loading model: {e}\n")
                import traceback
                traceback.print_exc(file=logutils)
            self.df = None

    def calculate_match(self, job_title, student_skills):
        self.load_model()
        if self.df is None:
            return None

        job_title = job_title.lower()
        from sklearn.metrics.pairwise import cosine_similarity

        job_row = self.df[self.df["Job Title"].str.lower().str.contains(job_title)]
        if job_row.empty:
            return None

        job_index = job_row.index[0]
        job_vector = self.skill_vectors[job_index]

        student_vector = self.vectorizer.transform([student_skills.lower()])
        score = cosine_similarity(student_vector, job_vector)[0][0]
        
        with open("ai_debug.log", "a") as logutils:
             logutils.write(f"Calculation success. Score: {score}\n")

        return round(score * 100, 2)

    def get_skill_gap(self, job_title, student_skills):
        self.load_model()
        if self.df is None:
            return []

        job_title = job_title.lower()

        job_row = self.df[self.df["Job Title"].str.lower().str.contains(job_title)]
        if job_row.empty:
            return []

        job_skills = set(job_row.iloc[0]["skills"].split(","))
        student_skills = set(student_skills.lower().split(","))

        job_skills = {s.strip() for s in job_skills}
        student_skills = {s.strip() for s in student_skills}

        return sorted(list(job_skills - student_skills))

    def llm_search(self, query):
        """
        Uses Gemini API to provide ChatGPT-like search results.
        Tries multiple models (Flash, Pro) to ensure a response.
        """
        import requests
        import json
        
        api_key = os.environ.get('GEMINI_API_KEY')
        if not api_key:
            return "AI Search is currently unavailable because the API key is not configured. Please set GEMINI_API_KEY in your .env file."

        # List of models to try in order of preference
        models = ["gemini-1.5-flash", "gemini-pro", "gemini-1.5-flash-latest"]
        
        prompt = f"""
        You are Skill-Twin AI, a professional career assistant. 
        User query: {query}
        
        Provide a concise, helpful, and professional response related to career paths, job roles, skills, or learning resources. 
        If the query is unrelated, politely refocus.
        Format with bullet points for readability.
        """

        headers = {
            'Content-Type': 'application/json',
            'x-goog-api-key': api_key
        }
        data = {
            "contents": [{
                "parts": [{"text": prompt}]
            }]
        }

        last_error = ""
        for model in models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            try:
                response = requests.post(url, headers=headers, json=data, timeout=20)
                if response.status_code == 200:
                    result = response.json()
                    if 'candidates' in result and len(result['candidates']) > 0:
                        return result['candidates'][0]['content']['parts'][0]['text']
                
                last_error = f"{model}: {response.status_code} {response.text}"
                print(f"Gemini {model} failed: {response.status_code}")
                
            except Exception as e:
                last_error = str(e)
                print(f"Error calling Gemini {model}: {e}")

        return f"I'm having trouble connecting to the AI service. Error details: {last_error}. Please ensure your GEMINI_API_KEY is active and supports these models."

ai_engine = AIEngine()
