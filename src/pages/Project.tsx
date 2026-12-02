import { iconHandlers } from '../iconFx';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import LiveProjectPreview from '../LiveProjectPreview';
import Shot from '../Shot';
import { AutomationDemo, GymDemo } from '../Modals';
import { categoryLabels, projectById } from '../content';
import { Link } from '../router';
import { useReveals } from '../reveal';
import { scene } from '../store';
import { ProjectCard } from './Home';

export default function ProjectPage({ id, nextId, booted }: { id: string; nextId: string; booted: boolean }) {
  const p = projectById(id)!;
  const next = projectById(nextId)!;
  const root = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState(0);
  useReveals(root, booted, id);
  useEffect(() => { scene.caseScreen = screen; }, [screen]);
  useEffect(() => { document.title = `${p.title} — Abdullah Fida`; return () => { document.title = 'Abdullah Fida — Shopify, Web Apps & AI Automation'; }; }, [p.title]);

  const demo = p.visual === 'gym' ? <GymDemo /> : ['news', 'social', 'clips'].includes(p.visual) ? <AutomationDemo type={p.visual as 'news' | 'social' | 'clips'} /> : null;

  return <div ref={root} className="case">
    {/* Header */}
    <section className="case-head">
      <div className="decor decor-case" data-decor="case" {...iconHandlers('case')} aria-hidden="true" />
      <Link to="/#work" className="back" data-intro><ArrowLeft size={16} /> All work</Link>
      <div className="case-chips" data-intro><span className="chip chip-accent">{categoryLabels[p.category]}</span><span className="chip">{p.status}</span></div>
      <h1 data-intro-split>{p.title}</h1>
      <p className="case-headline" data-intro>{p.headline}</p>
      <dl className="case-meta" data-intro>
        <div><dt>Role</dt><dd>{p.role}</dd></div>
        <div><dt>Market</dt><dd>{p.market}</dd></div>
        <div><dt>Platform</dt><dd>{p.platform}</dd></div>
        <div><dt>Links</dt><dd>{p.url
          ? <><a className="link" href={p.url} target="_blank" rel="noreferrer">Visit site <ArrowUpRight size={14} /></a>{p.secondUrl && <a className="link" href={p.secondUrl} target="_blank" rel="noreferrer">{p.secondLabel} <ArrowUpRight size={14} /></a>}</>
          : 'Private system'}</dd></div>
      </dl>
    </section>

    {/* 3D hero */}
    <section className="case-stage-wrap" data-intro>
      <div className="case-stage" style={{ background: p.tint }} aria-label={`${p.title} shown on a laptop and phone`} role="img" />
      <div className="case-stage-bar">
        {p.screens.length > 1
          ? <div className="seg" role="group" aria-label="Choose a storefront">{p.screens.map((s, i) => <button key={s.desktop} className={screen === i ? 'active' : ''} aria-pressed={screen === i} onClick={() => setScreen(i)}>{s.label}</button>)}</div>
          : <span />}
        <span className="muted">{p.illustrative ? 'Interface illustration. The live system is private.' : 'Real captures of the live site.'}</span>
      </div>
    </section>

    {/* Overview */}
    <section className="case-section case-overview">
      <div data-reveal><p className="eyebrow">The business</p><p>{p.business}</p></div>
      <div data-reveal><p className="eyebrow">The challenge</p><p>{p.challenge}</p></div>
    </section>
    <section className="case-section">
      <p className="case-summary" data-split>{p.summary}</p>
      {p.outcome && <div className="outcome" data-reveal><strong>{p.outcome.value}<small>/mo</small></strong><span>{p.outcome.label}</span></div>}
    </section>

    {/* What I built */}
    <section className="case-section">
      <div className="section-head"><p className="eyebrow" data-reveal>What I built</p><h2 data-split>The work, piece by piece</h2></div>
      <div className="built">
        {p.built.map((b, i) => <article key={b.title} data-reveal><span className="num">{String(i + 1).padStart(2, '0')}</span><h3>{b.title}</h3><p>{b.body}</p></article>)}
      </div>
    </section>

    {/* Screens */}
    <section className="case-section">
      <div className="section-head"><p className="eyebrow" data-reveal>{p.illustrative ? 'Interface illustration' : 'Screens'}</p><h2 data-split>{p.illustrative ? 'How it works on screen' : 'Desktop and mobile'}</h2></div>
      {p.screens.map(s => <div className="shots" key={s.desktop} data-reveal>
        <figure className="shot-desktop"><span className="shot-bar"><i /><i /><i />{s.label && <em>{s.label}</em>}{!p.illustrative && <small>Hover to scroll</small>}</span><div className="shot-view"><Shot src={s.desktop} alt={`${p.title} ${s.label ?? ''} on desktop`} sizes="(max-width: 860px) 92vw, 900px" /></div></figure>
        <figure className="shot-mobile"><div className="shot-view"><Shot src={s.mobile} alt={`${p.title} ${s.label ?? ''} on mobile`} sizes="(max-width: 860px) 260px, 290px" /></div></figure>
      </div>)}
    </section>

    {(p.url || demo) && <section className="case-section">
      <div className="section-head"><p className="eyebrow" data-reveal>{p.url ? 'Try it' : 'Walkthrough'}</p><h2 data-split>{p.url ? 'Explore the live site' : 'See the flow in action'}</h2></div>
      <div className={`try ${p.url && demo ? 'try-two' : ''}`} data-reveal>
        {p.url && <LiveProjectPreview project={p} />}
        {demo}
      </div>
    </section>}

    <section className="case-section">
      <p className="eyebrow" data-reveal>Stack and focus</p>
      <div className="chips chips-lg" data-reveal>{p.stack.map(s => <span className="chip" key={s}>{s}</span>)}</div>
    </section>

    {/* Next */}
    <section className="case-section next">
      <div className="section-head section-head-row"><div><p className="eyebrow" data-reveal>Next project</p><h2 data-split>{next.title}</h2></div><Link to="/#work" className="link" data-reveal>All projects</Link></div>
      <div className="cards cards-single"><ProjectCard project={next} featured /></div>
    </section>

  </div>;
}
