import { iconHandlers } from '../iconFx';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Github, Linkedin } from '../BrandIcons';
import GitHubActivity from '../GitHubActivity';
import { categoryLabels, heroPanels, process, profile, projectById, projects, services } from '../content';
import type { Category, Project } from '../content';
import { Link } from '../router';
import { useReveals } from '../reveal';
import { onRingFocus, onRingHover, scene } from '../store';
import activity from '../data/github-activity.json';

function HeroBar() {
  const [i, setI] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => onRingFocus(setI), []);
  useEffect(() => onRingHover(setHovered), []);
  const panel = heroPanels[i];
  const p = projectById(panel.project)!;
  return <div className="hero-bar" data-intro>
    <div className="hero-now">
      <span className="hero-now-label">{hovered ? 'Click to open' : `Now showing · ${String(i + 1).padStart(2, '0')} / ${String(heroPanels.length).padStart(2, '0')}`}</span>
      <Link to={`/work/${p.id}`} className="hero-now-title" key={hovered ?? panel.label}>{hovered ?? panel.label} <ArrowUpRight size={18} /></Link>
    </div>
    <div className="hero-dots" aria-hidden="true">{heroPanels.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
    <div className="hero-arrows">
      <span className="chip">{categoryLabels[p.category]}</span>
      <button onClick={() => { scene.nudge = -1; }} aria-label="Previous project"><ArrowLeft size={17} /></button>
      <button onClick={() => { scene.nudge = 1; }} aria-label="Next project"><ArrowRight size={17} /></button>
    </div>
  </div>;
}

/** Drag the hero stage to spin the ring. */
function useRingDrag() {
  return {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      scene.dragging = true;
      let last = e.clientX;
      const el = e.currentTarget;
      el.classList.add('is-dragging');
      const move = (ev: PointerEvent) => { scene.dragDelta += ev.clientX - last; last = ev.clientX; };
      const up = () => { scene.dragging = false; el.classList.remove('is-dragging'); removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    },
  };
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
  const drag = useRingDrag();

  return <div ref={root}>
    {/* Hero */}
    <section className="hero" aria-labelledby="hero-title">
      {/* The 3D ring of project screens sits on top; the headline reads underneath it. */}
      <div className="hero-stage" aria-label="Rotating gallery of project screens. Drag to rotate, click a screen to open it." role="img" {...drag} />
      <div className="hero-copy">
        <span className="pill" data-intro><i className="pill-dot" />Abdullah Fida · Shopify & full-stack developer</span>
        <h1 id="hero-title" data-intro-split>I build stores, websites and the automation behind them.</h1>
        <div className="hero-actions" data-intro>
          <a className="btn btn-dark" href="/#work" onClick={e => { e.preventDefault(); document.getElementById('work')?.scrollIntoView({ behavior: 'smooth' }); }}>See the work</a>
          <button className="btn btn-line" onClick={onContact}>Start a project</button>
        </div>
      </div>
      <HeroBar />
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
        <div className="decor decor-work" data-decor="work" {...iconHandlers('work')} aria-hidden="true" />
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
        <div className="decor decor-services" data-decor="services" {...iconHandlers('services')} aria-hidden="true" />
        <div className="decor decor-services-2" data-decor="services-2" {...iconHandlers('services-2')} aria-hidden="true" />
      </div>
      <div className="services">
        {services.map((s, i) => <article className="service" key={s.title} data-reveal onPointerEnter={() => { scene.hovered = `svc-${i}`; }} onPointerLeave={() => { scene.hovered = null; }}>
          <div className="icon-slot" data-icon={`svc-${i}`} {...iconHandlers(`svc-${i}`)} aria-hidden="true" />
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
        <div className="decor decor-process" data-decor="process" {...iconHandlers('process')} aria-hidden="true" />
      </div>
      <ol className="process">
        {process.map((s, i) => <li key={s.title} data-reveal onPointerEnter={() => { scene.hovered = `step-${i}`; }} onPointerLeave={() => { scene.hovered = null; }}><div className="icon-slot icon-slot-sm" data-icon={`step-${i}`} {...iconHandlers(`step-${i}`)} aria-hidden="true" /><span className="num">{String(i + 1).padStart(2, '0')}</span><h3>{s.title}</h3><p>{s.body}</p></li>)}
      </ol>
    </section>

    {/* About */}
    <section className="section about" id="about" aria-labelledby="about-title">
      <div>
        <p className="eyebrow" data-reveal>About</p>
        <h2 id="about-title" data-split>I stay involved after launch.</h2>
        <div className="decor-row" aria-hidden="true"><div className="decor decor-about" data-decor="about" {...iconHandlers('about')} /><div className="decor decor-about-2" data-decor="about-2" {...iconHandlers('about-2')} /></div>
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
  </div>;
}
