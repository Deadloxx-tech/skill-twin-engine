import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'dev_key_for_hackathon'
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL') or 'sqlite:///skill_twin.db'
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    
    # Custom paths
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    DATA_DIR = os.path.join(BASE_DIR, 'data')
    MODEL_PATH = os.path.join(DATA_DIR, 'skill_twin_model.pkl')
    JOB_DATA_PATH = os.path.join(DATA_DIR, 'JobsDatasetProcessed.csv')
    SYLLABUS_PATH = os.path.join(DATA_DIR, 'syllabus.csv')
