from flask import Blueprint, render_template, request, flash, redirect, url_for
from flask_login import login_required, current_user
from skill_twin.services.ai_engine import ai_engine
from skill_twin.models import AnalysisResult, db
from skill_twin.services.scraper_service import scraper_service

main = Blueprint('main', __name__)

@main.route('/')
def index():
    return render_template('index.html')





@main.route('/dashboard')
@login_required
def dashboard():
    # Fetch recent analyses
    recent_analyses = AnalysisResult.query.filter_by(user_id=current_user.id).order_by(AnalysisResult.created_at.desc()).limit(5).all()


    # Categorize skills for visualization
    categories = {
        'Frontend': ['html', 'css', 'javascript', 'react', 'vue', 'angular', 'tailwind', 'bootstrap'],
        'Backend': ['python', 'flask', 'django', 'java', 'node', 'express', 'sql', 'postgresql', 'mongodb', 'spring', 'laravel'],
        'Data Science': ['ml', 'machine learning', 'deep learning', 'nlp', 'pytorch', 'tensorflow', 'pandas', 'numpy', 'scikit-learn'],
        'DevOps/Tools': ['git', 'docker', 'kubernetes', 'aws', 'azure', 'gcp', 'redis']
    }
    
    skill_counts = {cat: 0 for cat in categories}
    user_skills = current_user.all_skills
    
    for skill in user_skills:
        for cat, keywords in categories.items():
            if skill in keywords:
                skill_counts[cat] += 1
                break

    return render_template('dashboard/index.html', 
                          user=current_user, 
                          analyses=recent_analyses, 
                          skill_stats=skill_counts,
                          all_skills=user_skills)

@main.route('/history')
@login_required
def history():
    # Fetch all analyses
    all_analyses = AnalysisResult.query.filter_by(user_id=current_user.id).order_by(AnalysisResult.created_at.desc()).all()
    return render_template('dashboard/history.html', user=current_user, analyses=all_analyses)

@main.route('/profile', methods=['GET', 'POST'])
@login_required
def profile():
    if request.method == 'POST':
        current_user.full_name = request.form.get('full_name')
        # current_user.university_name = request.form.get('university_name') # Field not in DB
        try:
            current_user.cgpa = float(request.form.get('cgpa'))
        except (ValueError, TypeError):
            pass # Keep old value or handle error
            
        current_user.github_link = request.form.get('github_link')
        current_user.linkedin_link = request.form.get('linkedin_link')
        current_user.manual_skills = request.form.get('manual_skills')
        
        db.session.commit()
        flash('Profile updated successfully!', 'success')
        return redirect(url_for('main.profile'))
        
    return render_template('dashboard/profile.html', user=current_user)

