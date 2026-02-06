from flask import Blueprint, render_template, request, flash, redirect, url_for
from flask_login import login_required, current_user
from skill_twin.services.ai_engine import ai_engine
from skill_twin.services.roadmap_gen import generate_roadmap
from skill_twin.services.scraper_service import scraper_service
from skill_twin.services.link_integrator import link_integrator
from skill_twin.services.skill_extractor import skill_extractor
from skill_twin.models import AnalysisResult, db
import json

analysis = Blueprint('analysis', __name__, url_prefix='/analysis')

@analysis.route('/new', methods=['GET', 'POST'])
@login_required
def new_analysis():
    # Attempt to auto-fetch skills from GitHub if available in profile
    github_skills = []
    if current_user.github_link:
        print(f"🔍 Found GitHub link for user: {current_user.github_link}")
        github_data = link_integrator.fetch_github_data(current_user.github_link)
        if github_data:
            github_skills = skill_extractor.extract_skills_from_github(github_data)
            print(f"✅ Extracted skills from GitHub: {github_skills}")

    if request.method == 'POST':
        target_role = request.form.get('target_role')
        manual_skills = request.form.get('skills')  # User manually entered skills
        
        # Combine manual skills and GitHub skills
        user_skill_list = []
        if manual_skills:
            user_skill_list.extend([s.strip().lower() for s in manual_skills.split(",") if s.strip()])
        
        # Add GitHub skills if available
        if github_skills:
            user_skill_list.extend([s.lower() for s in github_skills])
            
        # Add simple check for LinkedIn (placeholder for now as we don't have a real scraper)
        if current_user.linkedin_link:
            print(f"🔍 Found LinkedIn link: {current_user.linkedin_link}")
            # In a real app, we would scrape here. For now, we trust the user's profile context.
        
        # Deduplicate and convert to string
        student_skills = ", ".join(sorted(list(set(user_skill_list))))
        
        # Fallback if no skills found at all (and no manual input was forced)
        if not student_skills:
             # If completely empty, try to imply some basic skills or just error out slightly gracefully?
             # For now, let's assume if they have a profile they have *something*, else default.
            student_skills = "communication, problem solving" # Minimal default to prevent crash
        
        # 1. Calculate Match
        score = ai_engine.calculate_match(target_role, student_skills)
        
        gaps = []
        
        if score is None:
            # Fallback to Scraper Service for "Live" Analysis
            try:
                from skill_twin.services.scraper_service import scraper_service
                print(f"🔄 Switching to Live Scraper for role: {target_role}")
                
                # Fetch live jobs
                jobs = scraper_service.fetch_jobs(target_role)
                
                if not jobs:
                     flash(f"Could not find any jobs for '{target_role}'. Try a different title.", "error")
                     return redirect(url_for('analysis.new_analysis'))

                # Analyze gaps
                scraper_gaps = scraper_service.analyze_skill_gap(student_skills, jobs)
                
                # Convert to list of strings for compatibility
                gaps = [item['name'] for item in scraper_gaps]
                
                # Calculate a dynamic score based on gaps
                # If 0 gaps, 95%. Max penalty down to 30%.
                gap_penalty = len(gaps) * 5
                score = max(30.0, 95.0 - gap_penalty)
                
            except Exception as e:
                print(f"Scraper fallback error: {e}")
                flash(f"Job role '{target_role}' not found in our database and live search failed.", "warning")
                return redirect(url_for('analysis.new_analysis'))
        else:
            # 2. Get Gaps form Static Engine
            gaps = ai_engine.get_skill_gap(target_role, student_skills)
        
        # 3. Generate Roadmap
        roadmap = generate_roadmap(gaps, current_user.cgpa)
        
        # 4. Save Result
        result = AnalysisResult(
            user_id=current_user.id,
            target_role=target_role,
            match_score=score,
            missing_skills=json.dumps(gaps),
            roadmap=json.dumps(roadmap)
        )
        db.session.add(result)
        db.session.commit()
        
        return redirect(url_for('analysis.view_result', result_id=result.id))

    return render_template('dashboard/upload.html', user=current_user)

@analysis.route('/result/<int:result_id>')
@login_required
def view_result(result_id):
    result = AnalysisResult.query.get_or_404(result_id)
    if result.user_id != current_user.id:
        flash("Unauthorized access", "error")
        return redirect(url_for('main.dashboard'))
        
    roadmap_data = json.loads(result.roadmap)
    missing_skills = json.loads(result.missing_skills)
    
    # Fetch fresh live jobs for context
    live_jobs = scraper_service.fetch_jobs(result.target_role)
    
    # Pass the user object and live jobs to the template
    return render_template(
        'dashboard/result.html', 
        result=result, 
        roadmap=roadmap_data, 
        missing_skills=missing_skills,
        live_jobs=live_jobs,
        user=current_user
    )

@analysis.route('/live_market', methods=['GET', 'POST'])
@login_required
def live_market():
    from skill_twin.services.scraper_service import scraper_service
    
    if request.method == 'POST':
        target_role = request.form.get('target_role')
        if not target_role:
             flash("Please enter a job role", "warning")
             return redirect(url_for('analysis.live_market'))
             
        # Use user's profile skills or fallback
        user_skills = request.form.get('skills', '') 
        
        # 1. Fetch "Live" Jobs
        jobs = scraper_service.fetch_jobs(target_role)
        
        # 2. Analyze Gaps
        missing_skills = scraper_service.analyze_skill_gap(user_skills, jobs)
        
        return render_template(
            'dashboard/live_analysis.html',
            user=current_user,
            target_role=target_role,
            jobs=jobs,
            missing_skills=missing_skills
        )
        
    return render_template('dashboard/live_analysis.html', user=current_user)