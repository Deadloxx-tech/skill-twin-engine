from flask import Flask
from config import Config
from .extensions import db, login_manager
from .models import User, Resume, AnalysisResult

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Initialize Extensions
    db.init_app(app)
    login_manager.init_app(app)

    @login_manager.user_loader
    def load_user(user_id):
        return User.query.get(int(user_id))

    # Register Blueprints
    from .routes.auth import auth as auth_bp
    from .routes.main import main as main_bp
    from .routes.analysis import analysis as analysis_bp

    app.register_blueprint(auth_bp, url_prefix='/auth')
    app.register_blueprint(main_bp)
    app.register_blueprint(analysis_bp)

    # Create Database Tables
    with app.app_context():
        db.create_all()

    return app
