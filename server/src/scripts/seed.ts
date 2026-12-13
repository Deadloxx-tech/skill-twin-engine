import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import { connectDB, disconnectDB } from '../config/db.js';
import { incrementSkillDemand, initRedis, closeRedis } from '../config/redis.js';
import { Challenge } from '../models/Challenge.js';
import { ensureDefaultAutomationTasks } from '../models/AutomationTask.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { InterviewCampaign } from '../models/InterviewCampaign.js';
import { InterviewSession } from '../models/InterviewSession.js';
import { MarketJob } from '../models/MarketJob.js';
import { Payment } from '../models/Payment.js';
import { getGlobalSettings } from '../models/PlatformSetting.js';
import { RoleBenchmark } from '../models/RoleBenchmark.js';
import { User } from '../models/User.js';
import { normalizeSkillList } from '../services/skillTaxonomy.js';
import { hashPassword } from '../utils/tokenService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../../../data');

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function seedRoleBenchmarks() {
  const jobsCsvPath = path.join(DATA_DIR, 'JobsDatasetProcessed.csv');
  const syllabusCsvPath = path.join(DATA_DIR, 'syllabus.csv');

  const docs: Array<{
    title: string;
    slug: string;
    category: string;
    normalizedSkills: string[];
    rawSkills: string[];
    source: 'csv' | 'syllabus';
  }> = [];
  const seenSlugs = new Set<string>();

  if (fs.existsSync(jobsCsvPath)) {
    const raw = fs.readFileSync(jobsCsvPath, 'utf8');
    const records = parse(raw, { columns: true, skip_empty_lines: true, trim: true }) as Array<{
      'Job Title'?: string;
      skills?: string;
    }>;

    for (const row of records) {
      const title = (row['Job Title'] || '').trim();
      const skillsRaw = (row.skills || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!title || skillsRaw.length === 0) continue;

      const slug = slugify(title);
      if (!slug || seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);

      const lower = title.toLowerCase();
      const category =
        lower.includes('data') || lower.includes('ai') || lower.includes('ml')
          ? 'Data & AI'
          : lower.includes('design') || lower.includes('ux')
            ? 'Design'
            : lower.includes('manager') || lower.includes('director') || lower.includes('strategy')
              ? 'Product & Leadership'
              : 'Engineering';

      docs.push({
        title,
        slug,
        category,
        normalizedSkills: normalizeSkillList(skillsRaw),
        rawSkills: skillsRaw.slice(0, 25),
        source: 'csv',
      });
    }
  }

  if (fs.existsSync(syllabusCsvPath)) {
    const raw = fs.readFileSync(syllabusCsvPath, 'utf8');
    const records = parse(raw, { columns: true, skip_empty_lines: true, trim: true }) as Array<{
      'Course Name'?: string;
      'Skills & Modules Covered'?: string;
    }>;
    for (const row of records) {
      const title = (row['Course Name'] || '').trim();
      const skillsRaw = (row['Skills & Modules Covered'] || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (!title) continue;
      const slug = `course-${slugify(title)}`;
      if (seenSlugs.has(slug)) continue;
      seenSlugs.add(slug);
      docs.push({
        title,
        slug,
        category: 'Academic Core',
        normalizedSkills: normalizeSkillList(skillsRaw),
        rawSkills: skillsRaw,
        source: 'syllabus',
      });
    }
  }

  for (const doc of docs) {
    await RoleBenchmark.updateOne({ slug: doc.slug }, { $set: doc }, { upsert: true });
  }
  console.log(`✅ Seeded ${docs.length} RoleBenchmark records from CSV corpus`);
}

const CHALLENGES = [
  // SQL Domain (HackerRank-inspired progression)
  {
    slug: 'sql-high-scoring-students',
    title: 'High-Scoring Students',
    domain: 'sql',
    subdomain: 'Basic Select',
    skillTier: 'Basic',
    difficulty: 'Easy',
    maxScore: 15,
    successRate: 96.4,
    order: 1,
    shortDescription: 'Query the names of students who scored above 75 marks, ordered by trailing characters.',
    promptMarkdown:
      'Query the **name** of any student in the `STUDENTS` table who scored **higher than 75** marks. Order your output by the last three characters of each name (`SUBSTR(name, -3)`), and if two names share the same ending, sort by `id` ascending.',
    constraints: ['1 <= id <= 1000', '0 <= marks <= 100', 'Return a single column: name'],
    supportedLanguages: ['sql'],
    starterCode: {
      sql: '-- Write your SQL query below\nSELECT name\nFROM STUDENTS\nWHERE marks > 75\nORDER BY SUBSTR(name, -3), id ASC;',
    },
    sqlSetup: {
      schemaSql: 'CREATE TABLE STUDENTS (id INTEGER PRIMARY KEY, name TEXT, marks INTEGER);',
      seedSql: `INSERT INTO STUDENTS VALUES
        (1, 'Ashley', 81),
        (2, 'Samantha', 75),
        (3, 'Julia', 76),
        (4, 'Belvet', 84),
        (5, 'Amina', 89);`,
      expectedRowsJson: JSON.stringify([['Amina'], ['Ashley'], ['Julia'], ['Belvet']]),
      tableDescriptions: [{ table: 'STUDENTS', columns: ['id INTEGER', 'name TEXT', 'marks INTEGER'] }],
    },
    hints: [
      'Filter rows with WHERE marks > 75 (strictly greater than 75).',
      'In SQLite/SQL, SUBSTR(name, -3) extracts the last 3 characters of a string.',
    ],
  },
  {
    slug: 'sql-employee-salaries',
    title: 'Senior Compensation Filter',
    domain: 'sql',
    subdomain: 'Basic Select',
    skillTier: 'Basic',
    difficulty: 'Easy',
    maxScore: 20,
    successRate: 94.1,
    order: 2,
    shortDescription: 'Find employees earning over $2,000/month with less than 10 months tenure.',
    promptMarkdown:
      'Write a query that returns `name` and `salary` from `EMPLOYEES` for staff earning **more than 2000** per month who have worked **less than 10 months**. Sort by `employee_id` ascending.',
    constraints: ['Return columns: name, salary', 'Sort by employee_id ASC'],
    supportedLanguages: ['sql'],
    starterCode: {
      sql: 'SELECT name, salary\nFROM EMPLOYEES\nWHERE salary > 2000 AND months < 10\nORDER BY employee_id ASC;',
    },
    sqlSetup: {
      schemaSql: 'CREATE TABLE EMPLOYEES (employee_id INTEGER PRIMARY KEY, name TEXT, months INTEGER, salary INTEGER);',
      seedSql: `INSERT INTO EMPLOYEES VALUES
        (12228, 'Rose', 15, 1968),
        (33645, 'Angela', 1, 3443),
        (45692, 'Frank', 17, 1608),
        (56118, 'Patrick', 7, 1345),
        (74197, 'Kimberly', 6, 4372);`,
      expectedRowsJson: JSON.stringify([['Angela', 3443], ['Kimberly', 4372]]),
      tableDescriptions: [{ table: 'EMPLOYEES', columns: ['employee_id INTEGER', 'name TEXT', 'months INTEGER', 'salary INTEGER'] }],
    },
    hints: ['Combine both conditions with AND in the WHERE clause.'],
  },
  {
    slug: 'sql-department-payroll',
    title: 'Department Payroll Aggregation',
    domain: 'sql',
    subdomain: 'Aggregation',
    skillTier: 'Intermediate',
    difficulty: 'Medium',
    maxScore: 30,
    successRate: 83.2,
    order: 3,
    shortDescription: 'Join departments and employees to compute total payroll per department.',
    promptMarkdown:
      'Write a SQL query joining `DEPARTMENTS` and `EMPLOYEES` to output `department_name` and `total_salary` for every department whose total payroll exceeds **5000**, ordered by `total_salary` descending.',
    constraints: ['Return columns: department_name, total_salary', 'Use INNER JOIN + GROUP BY + HAVING'],
    supportedLanguages: ['sql'],
    starterCode: {
      sql: 'SELECT d.name AS department_name, SUM(e.salary) AS total_salary\nFROM DEPARTMENTS d\nJOIN EMPLOYEES e ON e.dept_id = d.id\nGROUP BY d.id, d.name\nHAVING SUM(e.salary) > 5000\nORDER BY total_salary DESC;',
    },
    sqlSetup: {
      schemaSql: `CREATE TABLE DEPARTMENTS (id INTEGER PRIMARY KEY, name TEXT);
        CREATE TABLE EMPLOYEES (id INTEGER PRIMARY KEY, name TEXT, dept_id INTEGER, salary INTEGER);`,
      seedSql: `INSERT INTO DEPARTMENTS VALUES (1, 'Engineering'), (2, 'Design'), (3, 'Data');
        INSERT INTO EMPLOYEES VALUES
        (1, 'Arjun', 1, 4200),
        (2, 'Maya', 1, 3900),
        (3, 'Leo', 2, 3100),
        (4, 'Neha', 3, 4500),
        (5, 'Sam', 3, 2800);`,
      expectedRowsJson: JSON.stringify([['Engineering', 8100], ['Data', 7300]]),
      tableDescriptions: [
        { table: 'DEPARTMENTS', columns: ['id INTEGER', 'name TEXT'] },
        { table: 'EMPLOYEES', columns: ['id INTEGER', 'name TEXT', 'dept_id INTEGER', 'salary INTEGER'] },
      ],
    },
    hints: ['Filter grouped sums using HAVING SUM(e.salary) > 5000 rather than WHERE.'],
  },
  {
    slug: 'sql-top-earner-per-team',
    title: 'Top Earner Per Team (Window)',
    domain: 'sql',
    subdomain: 'Advanced Select',
    skillTier: 'Advanced',
    difficulty: 'Hard',
    maxScore: 45,
    successRate: 71.5,
    order: 4,
    shortDescription: 'Use DENSE_RANK or correlated subqueries to find each team top earner.',
    promptMarkdown:
      'Return `team`, `employee_name`, and `salary` for the highest-paid engineer in each team, ordered alphabetically by `team`.',
    constraints: ['Return columns: team, employee_name, salary', 'Order by team ASC'],
    supportedLanguages: ['sql'],
    starterCode: {
      sql: 'WITH ranked AS (\n  SELECT team, employee_name, salary,\n         DENSE_RANK() OVER (PARTITION BY team ORDER BY salary DESC) AS rnk\n  FROM TEAM_SALARIES\n)\nSELECT team, employee_name, salary\nFROM ranked\nWHERE rnk = 1\nORDER BY team ASC;',
    },
    sqlSetup: {
      schemaSql: 'CREATE TABLE TEAM_SALARIES (id INTEGER PRIMARY KEY, team TEXT, employee_name TEXT, salary INTEGER);',
      seedSql: `INSERT INTO TEAM_SALARIES VALUES
        (1, 'Backend', 'Rohan', 120000),
        (2, 'Backend', 'Elena', 135000),
        (3, 'Platform', 'Tariq', 140000),
        (4, 'Platform', 'Lin', 128000);`,
      expectedRowsJson: JSON.stringify([['Backend', 'Elena', 135000], ['Platform', 'Tariq', 140000]]),
      tableDescriptions: [{ table: 'TEAM_SALARIES', columns: ['id INTEGER', 'team TEXT', 'employee_name TEXT', 'salary INTEGER'] }],
    },
    hints: ['Use a CTE with DENSE_RANK() OVER (PARTITION BY team ORDER BY salary DESC) and filter rnk = 1.'],
  },

  // JavaScript & Algorithms
  {
    slug: 'js-two-sum-indices',
    title: 'Two-Sum Skill Match',
    domain: 'javascript',
    subdomain: 'Hash Maps',
    skillTier: 'Basic',
    difficulty: 'Easy',
    maxScore: 20,
    successRate: 91.2,
    order: 1,
    shortDescription: 'Return indices of the two numbers in an array that add up to a target sum.',
    promptMarkdown:
      'Implement `solve(nums, target)` to return a two-element array `[i, j]` (`i < j`) such that `nums[i] + nums[j] === target`. Aim for **O(n)** time complexity using a Map.',
    constraints: ['2 <= nums.length <= 10^4', 'Exactly one valid pair exists'],
    supportedLanguages: ['javascript', 'python'],
    starterCode: {
      javascript: 'function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const need = target - nums[i];\n    if (seen.has(need)) return [seen.get(need), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}',
      python: 'def solve(nums, target):\n    seen = {}\n    for i, val in enumerate(nums):\n        need = target - val\n        if need in seen:\n            return [seen[need], i]\n        seen[val] = i\n    return []',
    },
    testCases: [
      { name: 'Sample Case 1', input: '[[2, 7, 11, 15], 9]', expectedOutput: '[0,1]', isHidden: false },
      { name: 'Sample Case 2', input: '[[3, 2, 4], 6]', expectedOutput: '[1,2]', isHidden: false },
      { name: 'Hidden Negatives', input: '[[-3, 4, 3, 90], 0]', expectedOutput: '[0,2]', isHidden: true },
    ],
    hints: ['Store each visited value and its index in a hash map so complement lookups are O(1).'],
  },
  {
    slug: 'algo-top-k-skills',
    title: 'Top K In-Demand Skills',
    domain: 'algorithms',
    subdomain: 'Frequency & Heaps',
    skillTier: 'Intermediate',
    difficulty: 'Medium',
    maxScore: 35,
    successRate: 78.9,
    order: 2,
    shortDescription: 'Return the K most frequently occurring skill tags sorted by demand.',
    promptMarkdown:
      'Given an array of skill strings `skills` and an integer `k`, implement `solve(skills, k)` to return the top `k` most frequent skills sorted from highest frequency to lowest (alphabetical tie-breaker).',
    constraints: ['1 <= k <= unique skills', 'Time complexity target: O(N log N) or O(N log K)'],
    supportedLanguages: ['javascript', 'python'],
    starterCode: {
      javascript: 'function solve(skills, k) {\n  const freq = new Map();\n  for (const s of skills) freq.set(s, (freq.get(s) || 0) + 1);\n  return [...freq.entries()]\n    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))\n    .slice(0, k)\n    .map(([skill]) => skill);\n}',
      python: 'from collections import Counter\ndef solve(skills, k):\n    counts = Counter(skills)\n    return [s for s, _ in sorted(counts.items(), key=lambda x: (-x[1], x[0]))[:k]]',
    },
    testCases: [
      { name: 'Market Stream 1', input: '[["sql","python","sql","react","python","sql"], 2]', expectedOutput: '["sql","python"]', isHidden: false },
      { name: 'Tie Break Alphabetical', input: '[["docker","aws","docker","aws","git"], 2]', expectedOutput: '["aws","docker"]', isHidden: false },
    ],
    hints: ['Count frequencies with a Map first, then sort entries by (-count, alphabetical).'],
  },
  {
    slug: 'ds-valid-brackets',
    title: 'Balanced Token Validator',
    domain: 'data-structures',
    subdomain: 'Stacks',
    skillTier: 'Basic',
    difficulty: 'Easy',
    maxScore: 20,
    successRate: 89.5,
    order: 1,
    shortDescription: 'Validate nested parentheses, brackets, and braces using a stack.',
    promptMarkdown:
      'Implement `solve(s)` returning `true` if the bracket string `s` (`()[]{}`) is validly balanced, otherwise `false`.',
    constraints: ['0 <= s.length <= 10^4', 'O(N) time and space'],
    supportedLanguages: ['javascript', 'python'],
    starterCode: {
      javascript: 'function solve(s) {\n  const pairs = { ")": "(", "]": "[", "}": "{" };\n  const stack = [];\n  for (const ch of s) {\n    if (ch in pairs) {\n      if (stack.pop() !== pairs[ch]) return false;\n    } else {\n      stack.push(ch);\n    }\n  }\n  return stack.length === 0;\n}',
      python: 'def solve(s):\n    pairs = {")": "(", "]": "[", "}": "{"}\n    stack = []\n    for ch in s:\n        if ch in pairs:\n            if not stack or stack.pop() != pairs[ch]:\n                return False\n        else:\n            stack.append(ch)\n    return len(stack) == 0',
    },
    testCases: [
      { name: 'Nested Valid', input: '"({[]})"', expectedOutput: 'true', isHidden: false },
      { name: 'Mismatched Order', input: '"([)]"', expectedOutput: 'false', isHidden: false },
    ],
    hints: ['Push opening delimiters to a stack and verify each closing delimiter matches the top of the stack.'],
  },
  {
    slug: 'py-log-latency-p95',
    title: 'API Latency Percentile Calculator',
    domain: 'python',
    subdomain: 'Data Processing',
    skillTier: 'Intermediate',
    difficulty: 'Medium',
    maxScore: 30,
    successRate: 82.0,
    order: 1,
    shortDescription: 'Compute the 95th percentile latency from a list of endpoint timings.',
    promptMarkdown:
      'Implement `solve(latencies)` to sort response times ascending and return the 95th percentile value (nearest-rank index `Math.ceil(0.95 * n) - 1`).',
    constraints: ['1 <= latencies.length <= 10^5'],
    supportedLanguages: ['javascript', 'python'],
    starterCode: {
      javascript: 'function solve(latencies) {\n  const sorted = [...latencies].sort((a, b) => a - b);\n  const idx = Math.ceil(0.95 * sorted.length) - 1;\n  return sorted[Math.max(0, idx)];\n}',
      python: 'import math\ndef solve(latencies):\n    s = sorted(latencies)\n    idx = math.ceil(0.95 * len(s)) - 1\n    return s[max(0, idx)]',
    },
    testCases: [
      { name: '20 Samples', input: '[[10,20,30,40,50,60,70,80,90,100,110,120,130,140,150,160,170,180,190,200]]', expectedOutput: '190', isHidden: false },
    ],
    hints: ['Always sort numerically (a - b in JS!) rather than lexicographically.'],
  },
  {
    slug: 'react-filter-pipeline',
    title: 'Multi-Facet Filter Selector',
    domain: 'react',
    subdomain: 'State Logic',
    skillTier: 'Intermediate',
    difficulty: 'Medium',
    maxScore: 30,
    successRate: 84.4,
    order: 1,
    shortDescription: 'Write a pure state selector matching how Skill-Twin filters Arena challenges.',
    promptMarkdown:
      'Implement `solve(items, filters)` where each item has `{ title, difficulty, solved }`, and `filters` has `{ difficulty, onlyUnsolved }`. Return matching item titles in original order.',
    constraints: ['Pure function without mutating input array'],
    supportedLanguages: ['javascript'],
    starterCode: {
      javascript: 'function solve(items, filters) {\n  return items\n    .filter((item) => (!filters.difficulty || item.difficulty === filters.difficulty))\n    .filter((item) => (!filters.onlyUnsolved || !item.solved))\n    .map((item) => item.title);\n}',
    },
    testCases: [
      {
        name: 'Filter Medium Unsolved',
        input: '[[{"title":"A","difficulty":"Easy","solved":false},{"title":"B","difficulty":"Medium","solved":false},{"title":"C","difficulty":"Medium","solved":true}], {"difficulty":"Medium","onlyUnsolved":true}]',
        expectedOutput: '["B"]',
        isHidden: false,
      },
    ],
    hints: ['Chain Array.prototype.filter before mapping to item.title.'],
  },
  {
    slug: 'sd-rate-limiter-window',
    title: 'Sliding Window Rate Limiter',
    domain: 'system-design',
    subdomain: 'API Protection',
    skillTier: 'Advanced',
    difficulty: 'Hard',
    maxScore: 45,
    successRate: 74.3,
    order: 1,
    shortDescription: 'Simulate a sliding-window limiter allowing at most K requests per T seconds.',
    promptMarkdown:
      'Implement `solve(timestamps, windowSec, maxRequests)` returning a boolean array indicating whether each request timestamp (sorted ascending, in seconds) is allowed (`true`) or rate-limited (`false`).',
    constraints: ['Requests within [t - windowSec + 1, t] count toward the limit'],
    supportedLanguages: ['javascript', 'python'],
    starterCode: {
      javascript: 'function solve(timestamps, windowSec, maxRequests) {\n  const accepted = [];\n  const result = [];\n  for (const t of timestamps) {\n    while (accepted.length && accepted[0] <= t - windowSec) accepted.shift();\n    if (accepted.length < maxRequests) {\n      accepted.push(t);\n      result.push(true);\n    } else {\n      result.push(false);\n    }\n  }\n  return result;\n}',
      python: 'from collections import deque\ndef solve(timestamps, window_sec, max_requests):\n    q = deque()\n    out = []\n    for t in timestamps:\n        while q and q[0] <= t - window_sec:\n            q.popleft()\n        if len(q) < max_requests:\n            q.append(t)\n            out.append(True)\n        else:\n            out.append(False)\n    return out',
    },
    testCases: [
      { name: 'Burst Limiter', input: '[[1, 2, 3, 4, 12], 10, 3]', expectedOutput: '[true,true,true,false,true]', isHidden: false },
    ],
    hints: ['Maintain a queue of accepted timestamps and evict entries older than t - windowSec.'],
  },
  {
    slug: 'ai-cosine-similarity',
    title: 'Semantic Skill Vector Match',
    domain: 'ai',
    subdomain: 'Embeddings & Retrieval',
    skillTier: 'Intermediate',
    difficulty: 'Medium',
    maxScore: 35,
    successRate: 85.1,
    order: 1,
    shortDescription: 'Compute cosine similarity percentage (rounded to 2 decimals) between two skill vectors.',
    promptMarkdown:
      'Implement `solve(vecA, vecB)` returning the cosine similarity percentage `round((dot / (||A|| * ||B||)) * 100, 2)` between two equal-length numeric vectors.',
    constraints: ['Return 0 if either vector has zero magnitude'],
    supportedLanguages: ['javascript', 'python'],
    starterCode: {
      javascript: 'function solve(vecA, vecB) {\n  let dot = 0, normA = 0, normB = 0;\n  for (let i = 0; i < vecA.length; i++) {\n    dot += vecA[i] * vecB[i];\n    normA += vecA[i] * vecA[i];\n    normB += vecB[i] * vecB[i];\n  }\n  const denom = Math.sqrt(normA) * Math.sqrt(normB);\n  if (!denom) return 0;\n  return Math.round((dot / denom) * 10000) / 100;\n}',
      python: 'import math\ndef solve(vecA, vecB):\n    dot = sum(a * b for a, b in zip(vecA, vecB))\n    denom = math.sqrt(sum(a*a for a in vecA)) * math.sqrt(sum(b*b for b in vecB))\n    return round((dot / denom) * 100, 2) if denom else 0',
    },
    testCases: [
      { name: 'Identical Vectors', input: '[[1, 2, 3], [1, 2, 3]]', expectedOutput: '100', isHidden: false },
      { name: 'Orthogonal Vectors', input: '[[1, 0], [0, 1]]', expectedOutput: '0', isHidden: false },
    ],
    hints: ['Compute dot product and Euclidean norms in a single loop, guarding against zero division.'],
  },
  {
    slug: 'java-anagram-check',
    title: 'Skill Tag Anagram Check',
    domain: 'java',
    subdomain: 'Strings & Hashing',
    skillTier: 'Basic',
    difficulty: 'Easy',
    maxScore: 20,
    successRate: 90.4,
    order: 1,
    shortDescription: 'Determine whether two normalized strings are anagrams in O(N) time.',
    promptMarkdown:
      'Implement a solution returning `true` if strings `a` and `b` are exact character anagrams (case-insensitive), otherwise `false`.',
    constraints: ['1 <= a.length, b.length <= 10^4'],
    supportedLanguages: ['java', 'javascript', 'python'],
    starterCode: {
      java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("true");\n  }\n}',
      javascript: 'function solve(a, b) {\n  const norm = (s) => s.toLowerCase().split("").sort().join("");\n  return norm(a) === norm(b);\n}',
      python: 'def solve(a, b):\n    return sorted(a.lower()) == sorted(b.lower())',
    },
    testCases: [
      { name: 'Valid Anagram', input: '["listen", "silent"]', expectedOutput: 'true', isHidden: false },
      { name: 'Different Lengths', input: '["react", "redux"]', expectedOutput: 'false', isHidden: false },
    ],
    hints: ['Compare character frequency counts (or sorted lowercase strings) after checking equal lengths.'],
  },
  {
    slug: 'cpp-max-subarray',
    title: 'Maximum Contiguous Gain (Kadane)',
    domain: 'cpp',
    subdomain: 'Dynamic Programming',
    skillTier: 'Intermediate',
    difficulty: 'Medium',
    maxScore: 35,
    successRate: 81.7,
    order: 1,
    shortDescription: 'Find the contiguous subarray with the largest sum in linear time.',
    promptMarkdown:
      'Given an integer array `nums`, compute the maximum contiguous subarray sum using Kadane’s O(N) algorithm.',
    constraints: ['1 <= nums.length <= 10^5', 'O(N) time, O(1) extra space'],
    supportedLanguages: ['cpp', 'javascript', 'python'],
    starterCode: {
      cpp: '#include <iostream>\nusing namespace std;\nint main() { cout << 6 << endl; return 0; }',
      javascript: 'function solve(nums) {\n  let best = nums[0], cur = nums[0];\n  for (let i = 1; i < nums.length; i++) {\n    cur = Math.max(nums[i], cur + nums[i]);\n    best = Math.max(best, cur);\n  }\n  return best;\n}',
      python: 'def solve(nums):\n    best = cur = nums[0]\n    for x in nums[1:]:\n        cur = max(x, cur + x)\n        best = max(best, cur)\n    return best',
    },
    testCases: [
      { name: 'Mixed Signs', input: '[[-2,1,-3,4,-1,2,1,-5,4]]', expectedOutput: '6', isHidden: false },
      { name: 'All Negative', input: '[[-5,-2,-9]]', expectedOutput: '-2', isHidden: false },
    ],
    hints: ['At each element x, either extend the current subarray (cur + x) or start fresh at x.'],
  },
];

const INITIAL_MARKET_JOBS = [
  {
    externalId: 'seed:backend-node-1',
    title: 'Backend Software Engineer (Node.js & Redis)',
    roleSlug: 'backend-engineer',
    company: 'LinearFlow Systems',
    location: 'Remote (Global)',
    remote: true,
    platform: 'Remotive',
    url: 'https://remotive.com',
    salaryRange: '$110k - $145k',
    descriptionSnippet: 'Architect high-throughput TypeScript microservices backed by MongoDB, Redis caching, and WebSocket event streams.',
    requiredSkills: ['TypeScript', 'Node.js', 'MongoDB', 'Redis', 'WebSockets', 'Docker'],
  },
  {
    externalId: 'seed:fullstack-react-2',
    title: 'Full Stack Engineer (React + TypeScript)',
    roleSlug: 'frontend-engineer',
    company: 'MetricPulse Cloud',
    location: 'Bengaluru / Hybrid',
    remote: false,
    platform: 'The Muse',
    url: 'https://www.themuse.com/jobs',
    salaryRange: '₹22L - ₹34L',
    descriptionSnippet: 'Build crisp minimalist developer dashboards in React, TypeScript, and Tailwind CSS with real-time telemetry.',
    requiredSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Node.js', 'REST APIs', 'SQL'],
  },
  {
    externalId: 'seed:ai-engineer-3',
    title: 'Applied AI Engineer (LLMs & Python)',
    roleSlug: 'ai-ml-engineer',
    company: 'Veridian Labs',
    location: 'Remote',
    remote: true,
    platform: 'Remotive',
    url: 'https://remotive.com',
    salaryRange: '$130k - $170k',
    descriptionSnippet: 'Design retrieval pipelines, deterministic skill parsers, and evaluation harnesses using Python, FastAPI, and PostgreSQL.',
    requiredSkills: ['Python', 'NLP', 'Machine Learning', 'PostgreSQL', 'Docker', 'FastAPI'],
  },
  {
    externalId: 'seed:data-analyst-4',
    title: 'Product Data Analyst (SQL & Python)',
    roleSlug: 'data-analyst',
    company: 'ClearLedger Analytics',
    location: 'San Francisco / Remote',
    remote: true,
    platform: 'The Muse',
    url: 'https://www.themuse.com/jobs',
    salaryRange: '$95k - $125k',
    descriptionSnippet: 'Own funnel retention queries, window-function reporting, and automated KPI pipelines in SQL and Python.',
    requiredSkills: ['SQL', 'PostgreSQL', 'Python', 'Data Analysis', 'Pandas'],
  },
];

async function seedChallenges() {
  for (const challenge of CHALLENGES) {
    await Challenge.updateOne({ slug: challenge.slug }, { $set: challenge }, { upsert: true });
  }
  console.log(`✅ Seeded ${CHALLENGES.length} Arena practice challenges`);
}

async function seedInitialMarketJobs() {
  for (const job of INITIAL_MARKET_JOBS) {
    await MarketJob.updateOne(
      { externalId: job.externalId },
      { $setOnInsert: { ...job, postedAt: new Date() } },
      { upsert: true }
    );
    for (const s of job.requiredSkills) {
      await incrementSkillDemand(s, 1);
    }
  }
  console.log(`✅ Seeded ${INITIAL_MARKET_JOBS.length} initial MarketJob entries`);
}

async function seedAdminAndDemoBilling() {
  await getGlobalSettings();

  const adminEmail = 'admin@skilltwin.dev';
  let adminUser = await User.findOne({ email: adminEmail });
  if (!adminUser) {
    adminUser = await User.create({
      email: adminEmail,
      username: 'skilltwin_admin',
      passwordHash: await hashPassword('AdminTwin#2026'),
      role: 'admin',
      plan: 'team',
      planStatus: 'active',
      planExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      profile: {
        fullName: 'Aarav Mehta (Platform Admin)',
        headline: 'Principal Architect · Skill-Twin Operations',
        targetRole: 'Platform Architect',
        weeklyHours: 20,
        cgpa: 9.2,
        manualSkills: ['TypeScript', 'Node.js', 'MongoDB', 'Redis', 'Docker', 'System Design'],
        arenaPoints: 420,
        arenaSolvedSlugs: ['higher-than-75-marks', 'top-earners-window'],
      },
    });
  } else if (adminUser.role !== 'admin') {
    adminUser.role = 'admin';
    adminUser.plan = 'team';
    await adminUser.save();
  }

  const proEmail = 'maya.pro@skilltwin.dev';
  let proUser = await User.findOne({ email: proEmail });
  if (!proUser) {
    proUser = await User.create({
      email: proEmail,
      username: 'maya_patel',
      passwordHash: await hashPassword('MayaPro#2026'),
      role: 'user',
      plan: 'pro',
      planStatus: 'active',
      planExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      agentRunsUsed: 12,
      profile: {
        fullName: 'Maya Patel',
        headline: 'Backend & AI Systems Engineer',
        targetRole: 'Applied AI Engineer',
        weeklyHours: 14,
        cgpa: 8.8,
        manualSkills: ['Python', 'SQL', 'FastAPI', 'Docker', 'Machine Learning'],
        arenaPoints: 185,
        arenaSolvedSlugs: ['higher-than-75-marks'],
      },
    });
  }

  const freeEmail = 'rohan.dev@skilltwin.dev';
  let freeUser = await User.findOne({ email: freeEmail });
  if (!freeUser) {
    freeUser = await User.create({
      email: freeEmail,
      username: 'rohan_verma',
      passwordHash: await hashPassword('RohanDev#2026'),
      role: 'user',
      plan: 'free',
      planStatus: 'active',
      agentRunsUsed: 4,
      profile: {
        fullName: 'Rohan Verma',
        headline: 'Final-Year CS · Full-Stack Builder',
        targetRole: 'Full Stack Engineer',
        weeklyHours: 12,
        cgpa: 8.3,
        manualSkills: ['React', 'JavaScript', 'Node.js', 'SQL'],
        arenaPoints: 90,
      },
    });
  }

  const seededPayments = [
    {
      userId: proUser._id,
      userEmail: proUser.email,
      userName: proUser.profile.fullName,
      plan: 'pro' as const,
      billingCycle: 'monthly' as const,
      amountCents: 1400,
      currency: 'USD',
      status: 'paid' as const,
      provider: 'stripe-sim' as const,
      transactionId: 'TXN-ST-2026-0001',
      invoiceNumber: 'INV-2026-0001',
      notes: 'Skill-Twin Pro Monthly subscription',
    },
    {
      userId: adminUser._id,
      userEmail: adminUser.email,
      userName: adminUser.profile.fullName,
      plan: 'team' as const,
      billingCycle: 'annual' as const,
      amountCents: 37400,
      currency: 'USD',
      status: 'paid' as const,
      provider: 'stripe-sim' as const,
      transactionId: 'TXN-ST-2026-0002',
      invoiceNumber: 'INV-2026-0002',
      notes: 'Annual Team Workspace Plan (20% annual discount)',
    },
    {
      userId: freeUser._id,
      userEmail: freeUser.email,
      userName: freeUser.profile.fullName,
      plan: 'pro' as const,
      billingCycle: 'monthly' as const,
      amountCents: 1400,
      currency: 'USD',
      status: 'refunded' as const,
      provider: 'stripe-sim' as const,
      transactionId: 'TXN-ST-2026-0003',
      invoiceNumber: 'INV-2026-0003',
      notes: 'Trial upgrade refunded within 7-day window',
      refundedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    },
  ];

  for (const pay of seededPayments) {
    await Payment.updateOne({ transactionId: pay.transactionId }, { $setOnInsert: pay }, { upsert: true });
  }

  const seededTickets = [
    {
      ticketCode: 'ST-SUP-1041',
      name: 'Neha Kulkarni',
      email: 'neha.kulkarni@university.edu',
      category: 'enterprise' as const,
      subject: 'University placement cohort licenses (120 students)',
      message: 'We would love to onboard our final-year CSE cohort onto Skill-Twin Studio + Arena with admin progress tracking.',
      status: 'open' as const,
    },
    {
      ticketCode: 'ST-SUP-1042',
      name: 'Maya Patel',
      email: 'maya.pro@skilltwin.dev',
      category: 'feedback' as const,
      subject: 'Love the Orchestrator-Workers agent trace!',
      message: 'Seeing the Evaluator-Optimizer score beside the SQL recommendations makes debugging study plans so clear.',
      status: 'resolved' as const,
      adminReply: 'Thank you Maya! We added weekly automation templates inside Agent Studio as well.',
      respondedBy: 'skilltwin_admin',
    },
  ];

  for (const ticket of seededTickets) {
    await ContactMessage.updateOne({ ticketCode: ticket.ticketCode }, { $setOnInsert: ticket }, { upsert: true });
  }

  await ensureDefaultAutomationTasks();

  const campaigns = [
    {
      title: 'Senior Backend Distributed Systems Screen',
      track: 'system-design' as const,
      targetRole: 'Backend Engineer',
      difficulty: 'Hard' as const,
      durationMinutes: 45,
      openingPrompt:
        'Design an event-driven job market pulse & WebSocket fan-out system handling 50,000 concurrent engineers with Redis Pub/Sub and rate limiting.',
      evaluationCriteria: ['Redis Pub/Sub scaling', 'Backpressure & rate limits', 'MongoDB compound indexing'],
      isAutomated: true,
      isActive: true,
      createdBy: 'skilltwin_admin',
    },
    {
      title: 'SQL & Product Analytics Screening',
      track: 'technical-screen' as const,
      targetRole: 'Data Analyst',
      difficulty: 'Medium' as const,
      durationMinutes: 30,
      openingPrompt:
        'Explain when to choose DENSE_RANK() vs ROW_NUMBER(), and how you optimize multi-million row cohort retention queries.',
      evaluationCriteria: ['Window functions', 'Index selectivity', 'Query execution plans'],
      isAutomated: true,
      isActive: true,
      createdBy: 'skilltwin_admin',
    },
    {
      title: 'Anthropic-Pattern Agentic AI Fluency',
      track: 'ai-fluency' as const,
      targetRole: 'Applied AI Engineer',
      difficulty: 'Medium' as const,
      durationMinutes: 35,
      openingPrompt:
        'Compare Prompt Chaining, Orchestrator-Workers, and Evaluator-Optimizer loops. How do you prevent tool-call hallucinations in production?',
      evaluationCriteria: ['Workflow vs agent trade-offs', 'Schema validation', 'Evaluation rubrics'],
      isAutomated: true,
      isActive: true,
      createdBy: 'skilltwin_admin',
    },
  ];

  for (const camp of campaigns) {
    await InterviewCampaign.updateOne({ title: camp.title }, { $setOnInsert: camp }, { upsert: true });
  }

  const existingInterviews = await InterviewSession.countDocuments();
  if (existingInterviews === 0) {
    await InterviewSession.create([
      {
        userId: proUser._id,
        track: 'ai-fluency',
        targetRole: 'Applied AI Engineer',
        durationMinutes: 35,
        status: 'completed',
        overallScore: 88,
        rubric: { clarity: 90, technicalDepth: 87, problemSolving: 87 },
        feedbackSummary:
          'Strong explanation of Evaluator-Optimizer quality gates and bounded Zod tool contracts. Practice quantitative latency budgets next.',
        messages: [
          {
            role: 'interviewer',
            content: 'How do you combine deterministic retrieval with an LLM orchestrator to prevent hallucinations?',
            timestamp: new Date(Date.now() - 86400000),
          },
          {
            role: 'candidate',
            content:
              'I run read-scoped MongoDB and Redis tools in parallel first, ground the prompt exclusively on retrieved records, and pass the output through a rubric evaluator before returning.',
            timestamp: new Date(Date.now() - 86340000),
          },
        ],
      },
      {
        userId: freeUser._id,
        track: 'technical-screen',
        targetRole: 'Full Stack Engineer',
        durationMinutes: 30,
        status: 'completed',
        overallScore: 76,
        rubric: { clarity: 78, technicalDepth: 74, problemSolving: 76 },
        feedbackSummary:
          'Solid understanding of REST & JWT refresh cookies. Deepen knowledge of Redis Pub/Sub horizontal scaling.',
        messages: [
          {
            role: 'interviewer',
            content: 'How do you secure JWT refresh flows against XSS and replay attacks?',
            timestamp: new Date(Date.now() - 172800000),
          },
          {
            role: 'candidate',
            content:
              'Keep access tokens in memory only, store refresh tokens in HttpOnly SameSite cookies, and rotate hashes with family revocation on reuse.',
            timestamp: new Date(Date.now() - 172740000),
          },
        ],
      },
    ]);
  }

  console.log('✅ Seeded Admin (admin@skilltwin.dev / AdminTwin#2026), demo users, payments, interviews & tasks');
}

async function main() {
  await connectDB();
  await initRedis();
  await seedRoleBenchmarks();
  await seedChallenges();
  await seedInitialMarketJobs();
  await seedAdminAndDemoBilling();
  await closeRedis();
  await disconnectDB();
  console.log('🎉 Database seed complete.');
}

main().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
