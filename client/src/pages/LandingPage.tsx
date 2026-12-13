import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Code2,
  Compass,
  Layers,
  Menu,
  MessageSquare,
  Plus,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const MARQUEE_ROW_1 = [
  { label: 'Backend Engineers', img: '/images/role-backend.jpg' },
  { label: 'AI & ML Builders', img: '/images/role-ai-scientist.jpg' },
  { label: 'Software Architects', img: '/images/hero-cabin.jpg' },
  { label: 'Product & Full-Stack', img: '/images/role-collab.jpg' },
  { label: 'Platform Engineers', img: '/images/role-backend.jpg' },
  { label: 'Data Scientists', img: '/images/role-ai-scientist.jpg' },
];

const MARQUEE_ROW_2 = [
  { label: 'System Designers', img: '/images/role-collab.jpg' },
  { label: 'Cloud Specialists', img: '/images/role-backend.jpg' },
  { label: 'Research Engineers', img: '/images/role-ai-scientist.jpg' },
  { label: 'Frontend Makers', img: '/images/hero-cabin.jpg' },
  { label: 'Technical Leads', img: '/images/role-collab.jpg' },
  { label: 'CS Graduates', img: '/images/hero-cabin.jpg' },
];

const ROLE_SHOWCASE = [
  {
    id: 'software-engineer',
    role: 'Software Engineer',
    caption: 'Calm deep-work in a modern oak-and-glass cabin',
    skills: ['TypeScript', 'React', 'System Design'],
    img: '/images/hero-cabin.jpg',
    overlayTitle: 'still\nfocus.',
  },
  {
    id: 'backend-cloud',
    role: 'Backend & Cloud Architect',
    caption: 'Distributed APIs, Redis caching & infrastructure craft',
    skills: ['Node.js', 'Redis', 'Docker'],
    img: '/images/role-backend.jpg',
    overlayTitle: 'Scale\nready.',
  },
  {
    id: 'ai-scientist',
    role: 'AI & Data Scientist',
    caption: 'Model evaluation, SQL analytics & applied ML research',
    skills: ['Python', 'SQL', 'Machine Learning'],
    img: '/images/role-ai-scientist.jpg',
    overlayTitle: 'Signal\nfirst.',
  },
  {
    id: 'product-team',
    role: 'Full-Stack Product Team',
    caption: 'Collaborative architecture reviews & shared codebases',
    skills: ['MERN', 'APIs', 'Testing'],
    img: '/images/role-collab.jpg',
    overlayTitle: 'Shared\ncraft.',
  },
];

const BENTO_FEATURES = [
  {
    id: 'studio-bench',
    category: 'Career Studio',
    title: 'A place for your next role.',
    description: 'Upload a PDF resume, sync GitHub repos, and measure exact skill overlap without noisy guesswork.',
    tone: 'bg-[var(--bg-sage)]',
    badge: 'Role Benchmark',
    previewTitle: 'Backend Engineer · 88% Match',
    previewNote: '3 framing gaps surfaced from your GitHub repositories.',
    img: '/images/hero-cabin.jpg',
  },
  {
    id: 'arena-ide',
    category: 'Practice Arena',
    title: 'Practice where it counts.',
    description: 'Write SQL queries and JavaScript/Python solutions in a split-pane sandbox with instant test verification.',
    tone: 'bg-[var(--bg-taupe)]',
    badge: 'Isolated Sandbox',
    previewTitle: 'SELECT name FROM STUDENTS',
    previewNote: 'All sample & hidden assertions passed in 4ms.',
    img: '/images/role-backend.jpg',
  },
  {
    id: 'koda-mentor',
    category: 'Practice Arena',
    title: 'Guidance with context.',
    description: 'A thoughtful hint, complexity check, or interview follow-up from Koda—right beside the code you write.',
    tone: 'bg-[var(--bg-slate)]',
    badge: 'Koda AI Mentor',
    previewTitle: 'Koda · Socratic Hint',
    previewNote: 'Try DENSE_RANK() partitioned by team before filtering rnk = 1.',
    img: '/images/role-ai-scientist.jpg',
  },
  {
    id: 'live-pulse',
    category: 'Live Market',
    title: 'Real-time market pulse.',
    description: 'WebSocket streams backed by Upstash Redis surface surging skills and fresh job postings automatically.',
    tone: 'bg-[var(--bg-sage)]',
    badge: 'Redis + WebSockets',
    previewTitle: 'Live Demand Feed · Synced',
    previewNote: 'TypeScript, SQL, Docker, and System Design trending today.',
    img: '/images/role-collab.jpg',
  },
];

const PROCESS_STEPS = [
  {
    id: '01',
    label: 'Analyze',
    eyebrow: 'A clearer baseline',
    title: 'Less noise. More signal on what matters.',
    description:
      'Skill-Twin parses your resume and GitHub history, separates verified proof from missing skills, and builds an hour-budgeted roadmap.',
    cardTitle: 'Skill Twin Diagnostic',
    img: '/images/hero-cabin.jpg',
    bullets: ['Magic-byte PDF & TXT extraction', 'Verified GitHub repository proof', 'Framing gap & priority scoring'],
  },
  {
    id: '02',
    label: 'Practice',
    eyebrow: 'Focused execution',
    title: 'Solve real SQL & coding challenges side-by-side.',
    description:
      'Jump straight from a missing skill into a calm split-pane workspace with Monaco Editor, live terminal output, and Koda hints.',
    cardTitle: 'Interactive Coding Sandbox',
    img: '/images/role-backend.jpg',
    bullets: ['In-memory SQLite query runner', 'Isolated JS & multi-language sandbox', 'Star & points progression tracker'],
  },
  {
    id: '03',
    label: 'Interview',
    eyebrow: 'Ready for the room',
    title: 'Rehearse with Koda before the real panel.',
    description:
      'Run timed Technical Screen, Coding, System Design, or AI Fluency mock interviews and receive structured 3-axis rubric scoring.',
    cardTitle: 'Mock Interview Rubric',
    img: '/images/role-collab.jpg',
    bullets: ['Clarity, Depth & Problem Solving', 'Role-tailored follow-up probes', 'Points synced to your readiness'],
  },
];

const FAQS = [
  {
    q: 'What can I do with Skill-Twin?',
    a: 'Analyze your resume and GitHub against 2,300+ indexed industry roles, track live external job market demand, practice SQL and coding challenges in an isolated sandbox, and complete AI mock interviews with Koda.',
  },
  {
    q: 'Do I need external paid APIs to run the live market or code sandbox?',
    a: 'No. Live market feeds pull from free public job APIs (Remotive, The Muse, Arbeitnow, Jobicy), and the SQL & JavaScript sandboxes execute completely locally.',
  },
  {
    q: 'How are Career Studio and Practice Arena connected?',
    a: 'Every missing skill identified in Career Studio links directly to its corresponding domain track in Practice Arena. Solving challenges raises your verified Skill-Twin readiness.',
  },
];

function ScrollRevealCard({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.14 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-[0.98]'
      }`}
    >
      {children}
    </div>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [heroEmail, setHeroEmail] = useState('');
  const [quickFirst, setQuickFirst] = useState('');
  const [quickLast, setQuickLast] = useState('');
  const [quickEmail, setQuickEmail] = useState('');
  const [bentoFilter, setBentoFilter] = useState('All');
  const [activeStep, setActiveStep] = useState('01');
  const [activeRoleId, setActiveRoleId] = useState('software-engineer');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentStep = PROCESS_STEPS.find((s) => s.id === activeStep) || PROCESS_STEPS[0];
  const visibleBento =
    bentoFilter === 'All' ? BENTO_FEATURES : BENTO_FEATURES.filter((b) => b.category === bentoFilter);

  const handleQuickStart = (e: React.FormEvent, emailValue: string, nameValue = '') => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (emailValue.trim()) params.set('email', emailValue.trim());
    if (nameValue.trim()) params.set('name', nameValue.trim());
    navigate(`/register${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <div id="top" className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Sticky Minimal Editorial Navbar */}
      <header className="sticky top-0 z-40 bg-[var(--bg-canvas)]/90 backdrop-blur border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-7">
            <BrandLogo to="/" />

            <span className="hidden lg:inline-block h-4 w-px bg-[var(--border-hairline)]" />

            <nav className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[var(--text-secondary)]">
              <a href="#why" className="hover:text-[var(--text-primary)] transition-colors">
                Why Skill-Twin
              </a>
              <Link to="/aim" className="hover:text-[var(--text-primary)] transition-colors">
                Agentic AI
              </Link>
              <Link to="/about" className="hover:text-[var(--text-primary)] transition-colors">
                About
              </Link>
              <Link to="/pricing" className="hover:text-[var(--text-primary)] transition-colors">
                Pricing
              </Link>
              <Link to="/faqs" className="hover:text-[var(--text-primary)] transition-colors">
                FAQs
              </Link>
              <Link to="/contact" className="hover:text-[var(--text-primary)] transition-colors">
                Contact
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <Link
                  to="/studio/agents"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium spark-pill-ghost"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                  AI Agents
                </Link>
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary"
                >
                  Open Studio
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  Sign in
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-ghost"
                >
                  Start creating
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-full border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 space-y-2">
            <div className="grid grid-cols-2 gap-2 text-xs font-medium">
              <Link to="/about" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl border border-[var(--border-hairline)]">
                About
              </Link>
              <Link to="/aim" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl border border-[var(--border-hairline)]">
                Our Aim & AI
              </Link>
              <Link to="/pricing" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl border border-[var(--border-hairline)]">
                Pricing
              </Link>
              <Link to="/faqs" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl border border-[var(--border-hairline)]">
                FAQs
              </Link>
              <Link to="/contact" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl border border-[var(--border-hairline)]">
                Contact
              </Link>
              <Link to={user ? '/arena' : '/login'} onClick={() => setMobileMenuOpen(false)} className="px-3 py-2 rounded-xl border border-[var(--border-hairline)]">
                {user ? 'Practice Arena' : 'Sign in'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section (With Full-Bleed Editorial Cabin Photo) */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <Link
              to={user ? '/studio' : '/register'}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
              A shared space for career clarity
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.035em] leading-[1.06] text-[var(--text-primary)]">
              Measure. Practice.
              <br />
              Prove your readiness.
            </h1>

            <p className="text-[15px] sm:text-base text-[var(--text-secondary)] max-w-lg leading-relaxed">
              Bring your resume, your GitHub proof, and live market demand into one calm, focused workspace—paired with
              an interactive coding & SQL arena.
            </p>

            <form
              onSubmit={(e) => handleQuickStart(e, heroEmail)}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 max-w-md pt-2"
            >
              <input
                type="email"
                value={heroEmail}
                onChange={(e) => setHeroEmail(e.target.value)}
                placeholder="Your email goes here"
                className="flex-1 px-4 py-3 rounded-full text-sm spark-input"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold spark-pill-primary shrink-0 cursor-pointer"
              >
                Start creating
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </form>

            <div className="flex items-center gap-3 pt-1">
              <div className="flex -space-x-2">
                {['/images/hero-cabin.jpg', '/images/role-backend.jpg', '/images/role-ai-scientist.jpg'].map(
                  (src, idx) => (
                    <img
                      key={idx}
                      src={src}
                      alt="Skill-Twin role workspace"
                      className="h-7 w-7 rounded-full object-cover border-2 border-[var(--bg-canvas)]"
                    />
                  )
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                For the way you grow. <span className="text-[var(--text-secondary)]">Solo or with Koda AI.</span>
              </p>
            </div>
          </div>

          {/* Right Editorial 3D Motivational Visual Stage */}
          <div className="lg:col-span-6">
            <div className="relative rounded-[26px] overflow-hidden border border-[var(--border-hairline)] aspect-square max-h-[520px] w-full mx-auto bg-[#0b0a09] shadow-2xl group">
              <img
                src="/images/hero-lift.jpg"
                alt="Skill-Twin lifting your career up onto the platform"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/65 pointer-events-none" />

              {/* Top Motivational Header matching reference */}
              <div className="relative z-10 pt-7 sm:pt-9 px-6 text-center flex flex-col items-center">
                <span className="px-4 py-1 rounded-full bg-gradient-to-r from-[#8f2d08] via-[#d94f14] to-[#a8380b] text-white text-xs sm:text-sm font-medium shadow-lg border border-orange-400/30">
                  Skill-Twin Lifts Your
                </span>
                <h3 className="mt-1 text-3xl sm:text-5xl font-bold tracking-[-0.03em] bg-gradient-to-b from-[#ff944d] to-[#e85612] bg-clip-text text-transparent drop-shadow">
                  Career Up
                </h3>
              </div>

              {/* Callout Pointer: Skill-Twin Solution (pointing to orange helper figure) */}
              <div className="absolute top-[33%] left-[7%] sm:left-[10%] z-10 flex items-center gap-2 pointer-events-none">
                <div className="text-left">
                  <div className="text-xs sm:text-sm font-medium text-white leading-tight">
                    Skill-Twin
                    <br />
                    Solution
                  </div>
                </div>
                <svg className="w-8 h-6 text-white/85 shrink-0" viewBox="0 0 36 24" fill="none">
                  <path
                    d="M2 6 L30 18 M30 18 L22 19 M30 18 L26 11"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              {/* Callout Pointer: Your Career (pointing to climbing grey figure) */}
              <div className="absolute top-[56%] right-[6%] sm:right-[9%] z-10 flex items-center gap-2 pointer-events-none">
                <svg className="w-8 h-6 text-white/85 shrink-0" viewBox="0 0 36 24" fill="none">
                  <path
                    d="M34 6 L6 18 M6 18 L14 19 M6 18 L10 11"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="text-right">
                  <div className="text-xs sm:text-sm font-medium text-white leading-tight">
                    Your
                    <br />
                    Career
                  </div>
                </div>
              </div>

              {/* Bottom Motivational Pill */}
              <div className="absolute bottom-5 inset-x-0 z-10 flex justify-center px-4">
                <Link
                  to={user ? '/studio/analyze' : '/register'}
                  className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#11100f]/90 backdrop-blur border border-orange-500/45 text-[11px] sm:text-xs font-medium text-[#f4f3ef] hover:border-orange-400 transition-colors"
                >
                  <span>Time to pull your career back up</span>
                  <span className="h-5 w-5 rounded-full bg-gradient-to-tr from-[#ea580c] to-[#fb923c] flex items-center justify-center text-white">
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Card Minimal Value Strip */}
      <section id="why" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 border-t border-[var(--border-hairline)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
          <div className="lg:col-span-7">
            <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.08]">
              Less getting in the way.
              <br />
              More moving forward.
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Career prep needs room to focus. We give you one uncluttered place to benchmark, practice, and prove your
              skills.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Layers,
              title: 'One place for your profile',
              desc: 'Resumes, GitHub languages, and verified Arena solves live together—no scattered spreadsheets.',
            },
            {
              icon: MessageSquare,
              title: 'Feedback that sharpens code',
              desc: 'Koda gives Socratic hints, complexity checks, and interview probes right beside your editor.',
            },
            {
              icon: Compass,
              title: 'Space to close real gaps',
              desc: 'Every missing skill in your roadmap links directly to hands-on SQL and algorithmic challenges.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="spark-card p-7 space-y-5">
                <div className="h-9 w-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-[-0.01em] mb-2">{card.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{card.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* MIDDLE SCROLL PICTURE SECTION: Men & Women Working Across Different Job Roles in Cabins */}
      <section
        id="workspaces"
        className="max-w-7xl mx-auto px-5 sm:px-8 py-20 border-t border-[var(--border-hairline)]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Sticky Editorial Left Column while scrolling through Role Photos */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <span className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              Workspaces & Roles
            </span>
            <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.08]">
              Built for every seat
              <br />
              in the studio.
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-md">
              From solo software engineers in quiet oak cabins to AI scientists and collaborative full-stack teams,
              Skill-Twin adapts to the exact technical bar of each role.
            </p>

            {/* Quick Role Selector Pills */}
            <div className="space-y-2 pt-2">
              {ROLE_SHOWCASE.map((item) => (
                <a
                  key={item.id}
                  href={`#role-card-${item.id}`}
                  onClick={() => setActiveRoleId(item.id)}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl border text-xs font-medium transition-colors ${
                    activeRoleId === item.id
                      ? 'bg-[var(--bg-sage)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{item.role}</span>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {item.skills.slice(0, 2).join(' · ')}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* Scroll-Reactive Editorial Picture Grid (2x2 + Scroll Reveal) */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {ROLE_SHOWCASE.map((item, idx) => (
              <ScrollRevealCard key={item.id} delay={idx * 90}>
                <div
                  id={`role-card-${item.id}`}
                  onMouseEnter={() => setActiveRoleId(item.id)}
                  className="spark-card overflow-hidden group"
                >
                  <div className="relative h-64 overflow-hidden">
                    <img
                      src={item.img}
                      alt={item.role}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-2">
                      <div className="text-2xl font-medium tracking-[-0.03em] leading-[1.02] text-white whitespace-pre-line">
                        {item.overlayTitle}
                      </div>
                      <Link
                        to={user ? '/studio/analyze' : '/register'}
                        className="h-8 w-8 rounded-full bg-white/90 text-[#111211] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform"
                        aria-label={`Analyze ${item.role}`}
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-semibold tracking-[-0.01em]">{item.role}</h3>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{item.caption}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.skills.map((s) => (
                        <span
                          key={s}
                          className="px-2.5 py-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[10px] font-mono text-[var(--text-secondary)]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </ScrollRevealCard>
            ))}
          </div>
        </div>
      </section>

      {/* Dual-Row Infinite Horizontal Marquee Scroller WITH REAL PHOTO THUMBNAILS */}
      <section className="py-16 border-t border-[var(--border-hairline)] overflow-hidden marquee-wrapper">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 text-center mb-10">
          <h2 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em]">For every ambitious mind.</h2>
        </div>

        <div className="space-y-4">
          <div className="animate-marquee-left gap-5">
            {[...MARQUEE_ROW_1, ...MARQUEE_ROW_1].map((item, idx) => (
              <div
                key={`r1-${idx}`}
                className="flex items-center gap-3.5 pr-8 pl-2 py-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0"
              >
                <img
                  src={item.img}
                  alt={item.label}
                  className="h-11 w-14 rounded-xl object-cover border border-[var(--border-hairline)]"
                />
                <span className="text-sm font-medium tracking-[-0.01em] whitespace-nowrap">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="animate-marquee-right gap-5">
            {[...MARQUEE_ROW_2, ...MARQUEE_ROW_2].map((item, idx) => (
              <div
                key={`r2-${idx}`}
                className="flex items-center gap-3.5 pr-8 pl-2 py-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0"
              >
                <img
                  src={item.img}
                  alt={item.label}
                  className="h-11 w-14 rounded-xl object-cover border border-[var(--border-hairline)]"
                />
                <span className="text-sm font-medium tracking-[-0.01em] whitespace-nowrap">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Filterable Bento Showcase Grid */}
      <section id="features" className="max-w-7xl mx-auto px-5 sm:px-8 py-20 border-t border-[var(--border-hairline)]">
        <div className="text-center max-w-xl mx-auto mb-10 space-y-3">
          <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.08]">
            Good careers need
            <br />a calm place to grow.
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            From your first resume scan to your final mock interview, everything belongs in one place.
          </p>

          <div className="pt-3 inline-flex flex-wrap justify-center gap-1.5 p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            {['All', 'Career Studio', 'Practice Arena', 'Live Market'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setBentoFilter(tab)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  bentoFilter === tab
                    ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleBento.map((item) => (
            <div
              key={item.id}
              className={`rounded-[22px] p-7 sm:p-8 ${item.tone} border border-[var(--border-hairline)] flex flex-col justify-between min-h-[360px] group`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-2xl font-medium tracking-[-0.02em] mb-2">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-sm leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <Link
                  to={user ? (item.category === 'Practice Arena' ? '/arena' : '/studio') : '/register'}
                  className="h-9 w-9 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                  aria-label={item.title}
                >
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-8 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden shadow-md transform -rotate-1 group-hover:rotate-0 transition-transform duration-300 grid grid-cols-1 sm:grid-cols-5">
                <img src={item.img} alt={item.title} className="sm:col-span-2 h-32 sm:h-full w-full object-cover" />
                <div className="sm:col-span-3 p-4 flex flex-col justify-center">
                  <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] mb-1.5">
                    <span>{item.badge}</span>
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  </div>
                  <div className="text-sm font-semibold text-[var(--text-primary)] mb-1">{item.previewTitle}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{item.previewNote}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 3-Step Tabbed Process Scroller */}
      <section id="process" className="max-w-6xl mx-auto px-5 sm:px-8 py-20 border-t border-[var(--border-hairline)]">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-3">
          <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.08]">
            From a first thought
            <br />
            to a hired engineer.
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Measure what matters. Build the missing skills, step by step.
          </p>

          <div className="pt-4 inline-flex items-center gap-1 p-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            {PROCESS_STEPS.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setActiveStep(step.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  activeStep === step.id
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="font-mono mr-1.5 opacity-60">{step.id}</span>
                {step.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] p-6 sm:p-10 bg-[var(--bg-sage)] border border-[var(--border-hairline)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <img
              src={currentStep.img}
              alt={currentStep.cardTitle}
              className="w-full h-56 object-cover rounded-2xl border border-[var(--border-hairline)] mb-2"
            />
            <span className="text-xs font-mono text-[var(--text-muted)] block">{currentStep.eyebrow}</span>
            <h3 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] leading-snug">
              {currentStep.title}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{currentStep.description}</p>
          </div>

          <div className="lg:col-span-6">
            <div className="spark-card p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Step {currentStep.id}
                </span>
                <Terminal className="h-4 w-4 text-[var(--accent-sage)]" />
              </div>
              <div className="text-base font-semibold">{currentStep.cardTitle}</div>
              <ul className="space-y-2.5">
                {currentStep.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                    <span className="h-5 w-5 rounded-full bg-[var(--bg-sage)] flex items-center justify-center shrink-0">
                      <Check className="h-3 w-3 text-[var(--text-primary)]" />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Horizontal Rule Tracks Section */}
      <section id="tracks" className="max-w-6xl mx-auto px-5 sm:px-8 py-16 border-t border-[var(--border-hairline)]">
        <div className="divide-y divide-[var(--border-hairline)]">
          {[
            {
              name: 'Career Studio',
              desc: 'Resume parsing, GitHub skill verification, JD gap diagnostics, and live WebSocket market pulse.',
              metric: 'Free',
              sub: 'For your individual career workspace',
              to: user ? '/studio' : '/register',
              cta: 'Open Studio',
              primary: false,
            },
            {
              name: 'Practice Arena',
              desc: '10 technical domains, isolated SQL & JavaScript execution sandboxes, and Koda AI mock interviews.',
              metric: '10 Tracks',
              sub: 'Included with your Skill-Twin account',
              to: user ? '/arena' : '/register',
              cta: 'Choose Arena',
              primary: true,
            },
          ].map((row) => (
            <div key={row.name} className="py-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-6 space-y-1.5">
                <h3 className="text-2xl font-medium tracking-[-0.02em]">{row.name}</h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md leading-relaxed">{row.desc}</p>
              </div>
              <div className="md:col-span-3">
                <div className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] font-mono">{row.metric}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{row.sub}</div>
              </div>
              <div className="md:col-span-3 md:text-right">
                <Link
                  to={row.to}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold ${
                    row.primary ? 'spark-pill-primary' : 'spark-pill-ghost'
                  }`}
                >
                  {row.cta}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Split Editorial Quick-Start & FAQ */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-20 border-t border-[var(--border-hairline)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <h2 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.08]">
                Your next role
                <br />
                deserves a little space.
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed max-w-sm">
                Make room for focused skill building. The offers follow naturally.
              </p>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
              {FAQS.map((item, idx) => (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                    className="w-full flex items-center justify-between text-left text-sm font-medium cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <Plus className={`h-4 w-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-45' : ''}`} />
                  </button>
                  {openFaq === idx && (
                    <p className="mt-2.5 text-xs text-[var(--text-secondary)] leading-relaxed">{item.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[24px] p-8 sm:p-10 bg-[var(--bg-sage)] border border-[var(--border-hairline)]">
              <div className="max-w-sm mx-auto text-center space-y-3 mb-7">
                <div className="h-9 w-9 mx-auto rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center">
                  <Code2 className="h-4 w-4" />
                </div>
                <h3 className="text-2xl font-medium tracking-[-0.02em]">
                  A fresh start.
                  <br />
                  Make it yours.
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">Create your Skill-Twin workspace in seconds.</p>
              </div>

              <form
                onSubmit={(e) => handleQuickStart(e, quickEmail, `${quickFirst} ${quickLast}`.trim())}
                className="space-y-3.5 max-w-sm mx-auto"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      First name
                    </label>
                    <input
                      type="text"
                      value={quickFirst}
                      onChange={(e) => setQuickFirst(e.target.value)}
                      placeholder="First name"
                      className="w-full px-3.5 py-2.5 rounded-full text-xs spark-input"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      Last name
                    </label>
                    <input
                      type="text"
                      value={quickLast}
                      onChange={(e) => setQuickLast(e.target.value)}
                      placeholder="Last name"
                      className="w-full px-3.5 py-2.5 rounded-full text-xs spark-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    value={quickEmail}
                    onChange={(e) => setQuickEmail(e.target.value)}
                    placeholder="name@university.edu"
                    className="w-full px-3.5 py-2.5 rounded-full text-xs spark-input"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold spark-pill-primary cursor-pointer"
                >
                  Continue to setup
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Multi-Column Editorial Footer */}
      <footer className="border-t border-[var(--border-hairline)] pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-14">
            <div className="lg:col-span-5 space-y-3">
              <BrandLogo to="/" />
              <p className="text-xs text-[var(--text-muted)] max-w-xs leading-relaxed">
                A calmer space for your next career leap—powered by Agentic AI workflows, live market streams, and isolated sandboxes.
              </p>
            </div>

            <div className="lg:col-span-2 space-y-2.5 text-xs">
              <div className="text-[var(--text-muted)] mb-3">Company</div>
              <Link to="/about" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                About Us <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Link to="/aim" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Our Aim & AI <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Link to="/faqs" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                FAQs <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Link to="/contact" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Contact <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="lg:col-span-3 space-y-2.5 text-xs">
              <div className="text-[var(--text-muted)] mb-3">Workspaces</div>
              <Link to="/studio" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Career Studio <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Link to="/studio/agents" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Agentic AI Lab <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Link to="/arena" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Practice Arena <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Link to="/pricing" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Pro Plans <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="lg:col-span-2 space-y-2.5 text-xs">
              <div className="text-[var(--text-muted)] mb-3">Access</div>
              <Link to="/login" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Sign in <ArrowUpRight className="h-3 w-3" />
              </Link>
              <Link to="/register" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                Create account <ArrowUpRight className="h-3 w-3" />
              </Link>
              {user?.role === 'admin' && (
                <Link to="/admin" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  Admin Console <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>

          <div className="pt-6 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--text-muted)] pr-24">
            <span>© {new Date().getFullYear()} Skill-Twin</span>
            <a href="#top" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">
              Back to top <ArrowUp className="h-3 w-3" />
            </a>
          </div>
        </div>
      </footer>

      <ThemeToggle floating />
    </div>
  );
}
