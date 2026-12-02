import { iconHandlers } from './iconFx';
import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowUp, ArrowUpRight, Menu, X } from 'lucide-react';
import { Linkedin } from './BrandIcons';
import { ContactModal } from './Modals';
import { heroPanels, projectById, projects, profile, tex } from './content';
import { Link, navigate, usePath } from './router';
import { reducedMotion } from './reveal';
import { scene } from './store';
import type { Route } from './three/World';
import Home from './pages/Home';
import ProjectPage from './pages/Project';

const worldImport = import('./three/World'); // start downloading the 3D code immediately
const World = lazy(() => worldImport);

class SceneBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function parseRoute(path: string): Route {
  const m = path.match(/^\/work\/([\w-]+)/);
  const p = m && projectById(m[1]);
  if (p) {
    const i = projects.indexOf(p);
    return { page: 'project', id: p.id, next: projects[(i + 1) % projects.length].id };
  }
  return { page: 'home' };
}

export default function App() {
  const path = usePath();
  const route = parseRoute(path);
  const routeKey = route.page === 'project' ? route.id : 'home';

  const [contact, setContact] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [imagesReady, setImagesReady] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const booted = (fontsReady && sceneReady && imagesReady) || timedOut;
  const progress = [fontsReady, imagesReady, sceneReady].filter(Boolean).length / 3;
  const lenis = useRef<Lenis | null>(null);

  const onReady = useCallback(() => { performance.mark('boot:scene'); setSceneReady(true); }, []);
  const onFail = useCallback(() => setSceneReady(true), []);
  const openContact = useCallback(() => setContact(true), []);
  const closeContact = useCallback(() => setContact(false), []);

  // Boot: fonts + every device screen decoded + 3D compiled, then reveal everything together.
  useEffect(() => {
    (document.fonts?.ready ?? Promise.resolve()).then(() => { performance.mark('boot:fonts'); setFontsReady(true); });
    // Only the first screen's images gate the reveal; everything else streams in afterwards.
    const m = location.pathname.match(/^\/work\/([\w-]+)/);
    const p = m ? projectById(m[1]) : undefined;
    const first = p ? p.screens.flatMap(s => [tex(s.desktop), tex(s.mobile)]) : heroPanels.map(h => h.image);
    Promise.all(first.map(src => { const img = new Image(); img.src = src; return img.decode().catch(() => undefined); })).then(() => { performance.mark('boot:images'); setImagesReady(true); });
    const t = setTimeout(() => setTimedOut(true), 8000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!booted) return;
    document.documentElement.classList.remove('is-booting');
    scene.revealed = true;
    if (!reducedMotion) gsap.from('.world', { opacity: 0, duration: 1.4, ease: 'power2.out' });
  }, [booted]);

  // Smooth scrolling on GSAP's ticker so ScrollTrigger stays in sync.
  useEffect(() => {
    if (reducedMotion) return;
    const l = new Lenis({ duration: 1.15, easing: t => 1 - Math.pow(1 - t, 4) });
    lenis.current = l;
    l.on('scroll', (e: Lenis) => { scene.velocity = e.velocity; ScrollTrigger.update(); });
    const raf = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(raf); l.destroy(); lenis.current = null; };
  }, []);

  useEffect(() => {
    const locked = contact || menuOpen || !booted;
    if (locked) lenis.current?.stop(); else lenis.current?.start();
    document.documentElement.classList.toggle('is-locked', locked);
  }, [contact, menuOpen, booted]);

  // On navigation: jump to the top (or to a #section on the home page).
  useEffect(() => {
    setMenuOpen(false);
    const hash = location.hash;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = hash ? document.querySelector<HTMLElement>(hash) : null;
      if (el) lenis.current ? lenis.current.scrollTo(el, { offset: -20, duration: 1.4 }) : el.scrollIntoView();
      else { lenis.current?.scrollTo(0, { immediate: true }); window.scrollTo(0, 0); }
      ScrollTrigger.refresh();
    }));
  }, [path]);

  // Header: hide on scroll down, show on scroll up, frosted once scrolled.
  useEffect(() => {
    const header = document.querySelector('.site-header');
    const st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: self => {
      header?.classList.toggle('is-hidden', self.direction === 1 && self.scroll() > innerHeight * 0.5);
      header?.classList.toggle('is-scrolled', self.scroll() > 30);
    } });
    return () => st.kill();
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => { scene.pointerX = (e.clientX / innerWidth) * 2 - 1; scene.pointerY = (e.clientY / innerHeight) * 2 - 1; };
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);

  const goSection = (hash: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    if (route.page === 'home') {
      const el = document.querySelector<HTMLElement>(hash);
      if (el) lenis.current ? lenis.current.scrollTo(el, { offset: -20, duration: 1.4 }) : el.scrollIntoView();
      history.replaceState({}, '', '/' + hash);
    } else navigate('/' + hash);
  };
  const nav = [['#work', 'Work'], ['#services', 'Services'], ['#about', 'About']];

  return <div className="app">
    <div className={`boot ${booted ? 'is-done' : ''}`} aria-hidden="true">
      <span>Abdullah Fida</span>
      <i><b style={{ transform: `scaleX(${booted ? 1 : Math.max(0.08, progress)})` }} /></i>
    </div>
    <div className="world" aria-hidden="true">
      <SceneBoundary onFail={onFail}>
        <Suspense fallback={null}>
          <World route={route} onReady={onReady} paused={contact} motion={!reducedMotion} />
        </Suspense>
      </SceneBoundary>
    </div>

    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <Link className="logo" to="/" aria-label="Abdullah Fida, home"><span className="logo-dot" />Abdullah Fida</Link>
      <nav className="nav" aria-label="Main">{nav.map(([h, l]) => <a key={h} href={'/' + h} onClick={goSection(h)}>{l}</a>)}</nav>
      <div className="header-right">
        <button className="btn btn-dark btn-small header-cta" onClick={openContact}>Start a project</button>
        <button className="menu-btn" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
    </header>
    <div className={`mobile-menu ${menuOpen ? 'open' : ''}`} aria-hidden={!menuOpen}>
      {nav.map(([h, l], i) => <a key={h} href={'/' + h} tabIndex={menuOpen ? 0 : -1} style={{ transitionDelay: `${0.05 * i + 0.1}s` }} onClick={goSection(h)}>{l}</a>)}
      <button className="btn btn-dark" tabIndex={menuOpen ? 0 : -1} onClick={() => { setMenuOpen(false); openContact(); }}>Start a project</button>
    </div>

    <main id="main" key={routeKey}>
      {route.page === 'project'
        ? <ProjectPage id={route.id} nextId={route.next} booted={booted} />
        : <Home booted={booted} onContact={openContact} />}
    </main>

    <footer className="footer">
      <div className="footer-inner">
        <section className="footer-cta" aria-labelledby="footer-title">
          <div className="footer-cta-copy">
            <p className="eyebrow">Have a project in mind?</p>
            <h2 id="footer-title" className="footer-title">Ready when you are.</h2>
            <p className="footer-lead">A new store, a custom system, or a task you'd like to stop doing by hand. Send a message or put a short brief together.</p>
            <div className="footer-actions">
              <button className="btn btn-dark" onClick={openContact}>Start a project <ArrowUpRight size={17} /></button>
              <a className="btn btn-line" href={profile.linkedin} target="_blank" rel="noreferrer"><Linkedin size={16} />Message me on LinkedIn</a>
            </div>
          </div>
          <div className="icon-slot icon-slot-footer" data-icon="footer" {...iconHandlers('footer')} aria-hidden="true" />
        </section>

        <div className="footer-grid">
          <div className="footer-brand">
            <Link className="logo" to="/"><span className="logo-dot" />Abdullah Fida</Link>
            <p>Shopify stores, websites and AI automation, for businesses in the Netherlands, Pakistan, the UK and the US.</p>
          </div>
          <nav className="footer-col" aria-label="Footer">
            <span>Explore</span>
            <Link to="/">Home</Link>
            {nav.map(([h, l]) => <a key={h} href={'/' + h} onClick={goSection(h)}>{l}</a>)}
          </nav>
          <div className="footer-col">
            <span>Work</span>
            {projects.slice(0, 4).map(p => <Link key={p.id} to={`/work/${p.id}`}>{p.title}</Link>)}
          </div>
          <div className="footer-col">
            <span>Connect</span>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight size={14} /></a>
            <a href={profile.github} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={14} /></a>
            <a href="/cv/index.html" target="_blank" rel="noreferrer">View CV <ArrowUpRight size={14} /></a>
            <a href="/cv/abdullah-fida-cv.pdf" download="Abdullah-Fida-CV.pdf">Download CV</a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Abdullah Fida</span>
          <button className="footer-top" onClick={() => lenis.current ? lenis.current.scrollTo(0) : scrollTo(0, 0)}>Back to top <ArrowUp size={15} /></button>
        </div>
      </div>
    </footer>

    {contact && <ContactModal onClose={closeContact} />}
  </div>;
}
