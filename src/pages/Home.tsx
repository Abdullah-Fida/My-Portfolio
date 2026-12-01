import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Github, Linkedin } from '../BrandIcons';
import GitHubActivity from '../GitHubActivity';
import { categoryLabels, heroProjects, process, profile, projectById, projects, services } from '../content';
import type { Category, Project } from '../content';
import { Link } from '../router';
import { useReveals } from '../reveal';
import { onHeroIndex, scene } from '../store';
import activity from '../data/github-activity.json';

function HeroCaption() {
  const [i, setI] = useState(0);
  useEffect(() => onHeroIndex(setI), []);
  const p = projectById(heroProjects[i])!;
  return <div className="hero-caption" data-intro>
    <div className="hero-dots" aria-hidden="true">{heroProjects.map((id, k) => <i key={id} className={k === i ? 'on' : ''} />)}</div>
    <span className="hero-caption-label">On screen</span>
    <Link to={`/work/${p.id}`} className="hero-caption-title" key={p.id}>{p.title} <ArrowRight size={15} /></Link>
  </div>;
}

export function ProjectCard({ project, featured = false }: { project: Project; featured?: boolean }) {
  return <Link to={`/work/${project.id}`} className={`card ${featured ? 'card-featured' : ''}`} data-reveal
    onPointerEnter={() => { scene.hovered = project.id; }} onPointerLeave={() => { scene.hovered = null; }}>
    <div className="card-stage" data-stage={project.id} style={{ background: project.tint }}>
      {project.illustrative && <span className="card-note">Interface illustration</span>}
      {project.outcome && <span className="card-outcome"><strong>{project.outcome.value}</strong>/mo in sales</span>}
    </div>
    <div className="card-info">
      <div>
        <h3>{project.title}</h3>
        <p>{project.description}</p>
      </div>
      <div className="card-meta">
        <span className="chip">{categoryLabels[project.category]}</span>
        <span className="card-arrow" aria-hidden="true"><ArrowUpRight size={18} /></span>
      </div>
    </div>
  </Link>;
}

export default function Home({ booted, onContact }: { booted: boolean; onContact: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Category>('all');
  useReveals(root, booted, 'home');
  const list = projects.filter(p => filter === 'all' || p.category === filter);

  return <div ref={root}>
    {/* Hero */}
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <span className="pill" data-intro><i className="pill-dot" />Shopify · Web apps · AI automation</span>
        <h1 id="hero-title" data-intro-split>I build stores, websites and the automation behind them.</h1>
        <p className="hero-sub" data-intro>Hi, I'm Abdullah. I build and run Shopify stores, develop custom web apps, and set up AI agents that keep working after hours.</p>
        <div className="hero-actions" data-intro>
          <a className="btn btn-dark" href="/#work" onClick={e => { e.preventDefault(); document.getElementById('work')?.scrollIntoView({ behavior: 'smooth' }); }}>See the work</a>
          <button className="btn btn-line" onClick={onContact}>Start a project</button>
        </div>
      </div>
      <div className="hero-stage" aria-hidden="true" />
      <HeroCaption />
    </section>

    {/* Proof */}
    <section className="proof" aria-label="At a glance">
      <div data-reveal><strong>€<span data-count="300">300</span>k</strong><span>monthly sales across the TCG Plug stores I manage</span></div>
      <div data-reveal><strong><span data-count={projects.length}>{projects.length}</span></strong><span>stores, websites and systems shipped</span></div>
      <div data-reveal><strong><span data-count="3">3</span></strong><span>markets: Netherlands, Pakistan, UK</span></div>
      <div data-reveal><strong><span data-count={activity.total}>{activity.total}</span></strong><span>GitHub contributions this year</span></div>
    </section>

    {/* Work */}
    <section className="section" id="work" aria-labelledby="work-title">
      <div className="section-head section-head-row">
        <div>
          <p className="eyebrow" data-reveal>Selected work</p>
          <h2 id="work-title" data-split>Projects</h2>
        </div>
        <div className="filters" role="group" aria-label="Filter projects" data-reveal>
          {(Object.keys(categoryLabels) as Category[]).map(c => <button key={c} className={filter === c ? 'active' : ''} aria-pressed={filter === c} onClick={() => setFilter(c)}>{categoryLabels[c]}</button>)}
        </div>
      </div>
      <div className="cards">
        {list.map((p, i) => <ProjectCard key={p.id} project={p} featured={filter === 'all' && i === 0} />)}
      </div>
    </section>

    {/* Services */}
    <section className="section" id="services" aria-labelledby="services-title">
      <div className="section-head">
        <p className="eyebrow" data-reveal>Services</p>
        <h2 id="services-title" data-split>What I can help with</h2>
      </div>
      <div className="services">
        {services.map((s, i) => <article className="service" key={s.title} data-reveal>
          <span className="num">{String(i + 1).padStart(2, '0')}</span>
          <h3>{s.title}</h3>
          <p>{s.body}</p>
          <ul>{s.points.map(pt => <li key={pt}>{pt}</li>)}</ul>
        </article>)}
      </div>
    </section>

    {/* Process */}
    <section className="section section-tight" aria-labelledby="process-title">
      <div className="section-head">
        <p className="eyebrow" data-reveal>How I work</p>
        <h2 id="process-title" data-split>From first call to running smoothly</h2>
      </div>
      <ol className="process">
        {process.map((s, i) => <li key={s.title} data-reveal><span className="num">{String(i + 1).padStart(2, '0')}</span><h3>{s.title}</h3><p>{s.body}</p></li>)}
      </ol>
    </section>

    {/* About */}
    <section className="section about" id="about" aria-labelledby="about-title">
      <div>
        <p className="eyebrow" data-reveal>About</p>
        <h2 id="about-title" data-split>I stay involved after launch.</h2>
      </div>
      <div className="about-body" data-reveal>
        <p className="lead">I work on the part customers see and the systems behind it.</p>
        <p>My work ranges from Shopify store management to membership access, publishing tools and custom web applications. I currently manage the two TCG Plug stores. Alongside store work, I build with the MERN stack and connect AI agents to real publishing and content workflows.</p>
        <div className="chips">{['Shopify', 'React', 'Node.js', 'Express', 'MongoDB', 'TypeScript', 'Git', 'AI agents'].map(s => <span className="chip" key={s}>{s}</span>)}</div>
        <div className="links">
          <a className="link" href={profile.github} target="_blank" rel="noreferrer"><Github size={15} />GitHub</a>
          <a className="link" href={profile.linkedin} target="_blank" rel="noreferrer"><Linkedin size={15} />LinkedIn</a>
          <a className="link" href="/cv/index.html" target="_blank" rel="noreferrer">CV <ArrowUpRight size={14} /></a>
        </div>
      </div>
    </section>

    <GitHubActivity />

    <CTA onContact={onContact} />
  </div>;
}

export function CTA({ onContact, title = 'Have a project in mind?' }: { onContact: () => void; title?: string }) {
  return <section className="cta" aria-labelledby="cta-title">
    <h2 id="cta-title" data-split>{title}</h2>
    <p data-reveal>A new store, a custom system, or a task you'd like to stop doing by hand. Send a message on LinkedIn or put a short brief together.</p>
    <div className="cta-actions" data-reveal>
      <button className="btn btn-dark" onClick={onContact}>Write a project brief</button>
      <a className="btn btn-line" href={profile.linkedin} target="_blank" rel="noreferrer"><Linkedin size={16} />Message on LinkedIn</a>
    </div>
  </section>;
}
