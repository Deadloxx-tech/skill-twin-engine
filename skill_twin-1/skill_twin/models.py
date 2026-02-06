from .extensions import db
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime

class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(128))
    
    # Profile fields
    full_name = db.Column(db.String(100))
    cgpa = db.Column(db.Float)
    github_link = db.Column(db.String(200))
    linkedin_link = db.Column(db.String(200))
    manual_skills = db.Column(db.Text) # Comma-separated manually added skills
    
    # Relationships
    resumes = db.relationship('Resume', backref='owner', lazy='dynamic')
    analyses = db.relationship('AnalysisResult', backref='user', lazy='dynamic')


    @property
    def all_skills(self):
        skills = set()
        # Skills from resumes
        for resume in self.resumes:
            if resume.extracted_skills:
                skills.update([s.strip().lower() for s in resume.extracted_skills.split(',') if s.strip()])
        
        # Skills from manually added entries
        if self.manual_skills:
            skills.update([s.strip().lower() for s in self.manual_skills.split(',') if s.strip()])
        
        return sorted(list(skills))

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Resume(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    filename = db.Column(db.String(100)) # Original filename
    content_text = db.Column(db.Text) # Extracted text
    extracted_skills = db.Column(db.Text) # JSON or comma-separated string
    upload_date = db.Column(db.DateTime, default=datetime.utcnow)

class AnalysisResult(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    target_role = db.Column(db.String(100), nullable=False)
    match_score = db.Column(db.Float)
    missing_skills = db.Column(db.Text) # JSON string
    roadmap = db.Column(db.Text) # JSON string of the recommended roadmap
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


