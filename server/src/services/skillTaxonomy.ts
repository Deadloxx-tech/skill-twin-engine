export type SkillCategory =
  | 'Frontend'
  | 'Backend'
  | 'Databases'
  | 'Cloud & DevOps'
  | 'Data & AI'
  | 'CS Core';

interface SkillMeta {
  canonical: string;
  category: SkillCategory;
  aliases: string[];
  arenaDomain?: string;
}

const SKILL_CATALOG: SkillMeta[] = [
  // Languages
  { canonical: 'Python', category: 'Backend', aliases: ['python', 'py', 'python3'], arenaDomain: 'python' },
  { canonical: 'JavaScript', category: 'Frontend', aliases: ['javascript', 'js', 'ecmascript', 'es6'], arenaDomain: 'javascript' },
  { canonical: 'TypeScript', category: 'Frontend', aliases: ['typescript', 'ts'], arenaDomain: 'javascript' },
  { canonical: 'Java', category: 'Backend', aliases: ['java', 'jdk', 'jvm'], arenaDomain: 'java' },
  { canonical: 'C++', category: 'CS Core', aliases: ['c++', 'cpp'], arenaDomain: 'cpp' },
  { canonical: 'C', category: 'CS Core', aliases: ['c language'], arenaDomain: 'cpp' },
  { canonical: 'Go', category: 'Backend', aliases: ['go', 'golang'] },
  { canonical: 'Rust', category: 'Backend', aliases: ['rust', 'rustlang'] },
  { canonical: 'C#', category: 'Backend', aliases: ['c#', 'csharp', '.net', 'asp.net'] },
  { canonical: 'PHP', category: 'Backend', aliases: ['php', 'laravel'] },
  { canonical: 'Ruby', category: 'Backend', aliases: ['ruby', 'ruby on rails', 'rails'] },

  // Frontend
  { canonical: 'React', category: 'Frontend', aliases: ['react', 'reactjs', 'react.js'], arenaDomain: 'react' },
  { canonical: 'Next.js', category: 'Frontend', aliases: ['next.js', 'nextjs'], arenaDomain: 'react' },
  { canonical: 'Vue.js', category: 'Frontend', aliases: ['vue', 'vuejs', 'vue.js'] },
  { canonical: 'Angular', category: 'Frontend', aliases: ['angular', 'angularjs'] },
  { canonical: 'HTML5', category: 'Frontend', aliases: ['html', 'html5'] },
  { canonical: 'CSS3', category: 'Frontend', aliases: ['css', 'css3', 'scss', 'sass'] },
  { canonical: 'Tailwind CSS', category: 'Frontend', aliases: ['tailwind', 'tailwindcss', 'tailwind css'] },

  // Backend & APIs
  { canonical: 'Node.js', category: 'Backend', aliases: ['node', 'nodejs', 'node.js'], arenaDomain: 'javascript' },
  { canonical: 'Express.js', category: 'Backend', aliases: ['express', 'expressjs', 'express.js'], arenaDomain: 'javascript' },
  { canonical: 'Django', category: 'Backend', aliases: ['django'], arenaDomain: 'python' },
  { canonical: 'Flask', category: 'Backend', aliases: ['flask'], arenaDomain: 'python' },
  { canonical: 'FastAPI', category: 'Backend', aliases: ['fastapi'], arenaDomain: 'python' },
  { canonical: 'Spring Boot', category: 'Backend', aliases: ['spring', 'spring boot', 'springboot'], arenaDomain: 'java' },
  { canonical: 'REST APIs', category: 'Backend', aliases: ['rest', 'rest api', 'rest apis', 'restful'] },
  { canonical: 'GraphQL', category: 'Backend', aliases: ['graphql'] },
  { canonical: 'Microservices', category: 'Backend', aliases: ['microservices', 'microservice'] },
  { canonical: 'WebSockets', category: 'Backend', aliases: ['websocket', 'websockets', 'socket.io'], arenaDomain: 'system-design' },

  // Databases
  { canonical: 'SQL', category: 'Databases', aliases: ['sql', 't-sql', 'pl/sql'], arenaDomain: 'sql' },
  { canonical: 'PostgreSQL', category: 'Databases', aliases: ['postgresql', 'postgres', 'psql'], arenaDomain: 'sql' },
  { canonical: 'MySQL', category: 'Databases', aliases: ['mysql'], arenaDomain: 'sql' },
  { canonical: 'MongoDB', category: 'Databases', aliases: ['mongodb', 'mongo', 'nosql'] },
  { canonical: 'Redis', category: 'Databases', aliases: ['redis', 'caching'], arenaDomain: 'system-design' },
  { canonical: 'Elasticsearch', category: 'Databases', aliases: ['elasticsearch', 'elastic'] },

  // Cloud & DevOps
  { canonical: 'Docker', category: 'Cloud & DevOps', aliases: ['docker', 'containers'] },
  { canonical: 'Kubernetes', category: 'Cloud & DevOps', aliases: ['kubernetes', 'k8s'] },
  { canonical: 'AWS', category: 'Cloud & DevOps', aliases: ['aws', 'amazon web services'] },
  { canonical: 'Azure', category: 'Cloud & DevOps', aliases: ['azure', 'microsoft azure'] },
  { canonical: 'GCP', category: 'Cloud & DevOps', aliases: ['gcp', 'google cloud', 'google cloud platform'] },
  { canonical: 'Git', category: 'Cloud & DevOps', aliases: ['git', 'github', 'gitlab'] },
  { canonical: 'CI/CD', category: 'Cloud & DevOps', aliases: ['ci/cd', 'cicd', 'github actions', 'jenkins'] },
  { canonical: 'Linux', category: 'Cloud & DevOps', aliases: ['linux', 'ubuntu', 'bash', 'shell scripting'] },
  { canonical: 'Terraform', category: 'Cloud & DevOps', aliases: ['terraform', 'iac'] },

  // Data & AI
  { canonical: 'Machine Learning', category: 'Data & AI', aliases: ['machine learning', 'ml'], arenaDomain: 'ai' },
  { canonical: 'Deep Learning', category: 'Data & AI', aliases: ['deep learning', 'neural networks'], arenaDomain: 'ai' },
  { canonical: 'NLP', category: 'Data & AI', aliases: ['nlp', 'natural language processing', 'llm', 'llms'], arenaDomain: 'ai' },
  { canonical: 'PyTorch', category: 'Data & AI', aliases: ['pytorch'], arenaDomain: 'ai' },
  { canonical: 'TensorFlow', category: 'Data & AI', aliases: ['tensorflow', 'keras'], arenaDomain: 'ai' },
  { canonical: 'Scikit-learn', category: 'Data & AI', aliases: ['scikit-learn', 'sklearn'], arenaDomain: 'ai' },
  { canonical: 'Pandas', category: 'Data & AI', aliases: ['pandas'], arenaDomain: 'python' },
  { canonical: 'NumPy', category: 'Data & AI', aliases: ['numpy'], arenaDomain: 'python' },
  { canonical: 'Data Analysis', category: 'Data & AI', aliases: ['data analysis', 'analytics', 'tableau', 'power bi'], arenaDomain: 'sql' },

  // CS Core
  { canonical: 'Data Structures', category: 'CS Core', aliases: ['data structures', 'dsa'], arenaDomain: 'data-structures' },
  { canonical: 'Algorithms', category: 'CS Core', aliases: ['algorithms', 'algorithm', 'problem solving'], arenaDomain: 'algorithms' },
  { canonical: 'System Design', category: 'CS Core', aliases: ['system design', 'distributed systems', 'scalability'], arenaDomain: 'system-design' },
  { canonical: 'Operating Systems', category: 'CS Core', aliases: ['operating systems', 'os'] },
  { canonical: 'Computer Networks', category: 'CS Core', aliases: ['computer networks', 'networking', 'tcp/ip', 'http'] },
  { canonical: 'Cybersecurity', category: 'CS Core', aliases: ['security', 'cybersecurity', 'oauth', 'jwt'] },
  { canonical: 'Testing', category: 'CS Core', aliases: ['unit testing', 'integration testing', 'jest', 'pytest', 'testing'] },
  { canonical: 'Agile', category: 'CS Core', aliases: ['agile', 'scrum', 'jira'] },
];

const aliasToMeta = new Map<string, SkillMeta>();
for (const meta of SKILL_CATALOG) {
  aliasToMeta.set(meta.canonical.toLowerCase(), meta);
  for (const alias of meta.aliases) {
    aliasToMeta.set(alias.toLowerCase(), meta);
  }
}

export function normalizeSkill(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return '';
  const meta = aliasToMeta.get(cleaned);
  if (meta) return meta.canonical;
  return raw
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function normalizeSkillList(skills: string[]): string[] {
  const seen = new Set<string>();
  for (const raw of skills) {
    const norm = normalizeSkill(raw);
    if (norm && norm.length <= 50) {
      seen.add(norm);
    }
  }
  return Array.from(seen);
}

export function extractSkillsFromText(text: string): string[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  const found = new Set<string>();

  for (const meta of SKILL_CATALOG) {
    for (const alias of [meta.canonical.toLowerCase(), ...meta.aliases]) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|[^a-z0-9_+#.])${escaped}([^a-z0-9_+#.]|$)`, 'i');
      if (regex.test(lower)) {
        found.add(meta.canonical);
        break;
      }
    }
  }

  return Array.from(found).sort();
}

export function getSkillCategory(skill: string): SkillCategory {
  const meta = aliasToMeta.get(skill.trim().toLowerCase());
  return meta?.category ?? 'CS Core';
}

export function getArenaDomainForSkill(skill: string): string | undefined {
  const meta = aliasToMeta.get(skill.trim().toLowerCase());
  return meta?.arenaDomain;
}

export function categorizeUserSkills(skills: string[]): Record<SkillCategory, number> {
  const counts: Record<SkillCategory, number> = {
    Frontend: 0,
    Backend: 0,
    Databases: 0,
    'Cloud & DevOps': 0,
    'Data & AI': 0,
    'CS Core': 0,
  };

  for (const s of normalizeSkillList(skills)) {
    counts[getSkillCategory(s)] += 1;
  }

  return counts;
}

export function getAllCatalogSkillNames(): string[] {
  return SKILL_CATALOG.map((s) => s.canonical).sort();
}
