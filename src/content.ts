export type Category = 'all' | 'commerce' | 'development' | 'automation';

export const profile = {
  name: 'Abdullah Fida',
  github: 'https://github.com/Abdullah-Fida',
  linkedin: 'https://www.linkedin.com/in/abdullah-fida-88423b322',
  email: '',
  role: 'Shopify and full-stack developer',
};

export const categoryLabels: Record<Category, string> = {
  all: 'All work',
  commerce: 'Shopify',
  development: 'Web development',
  automation: 'AI & automation',
};

export interface Screen { desktop: string; mobile: string; label?: string }

export interface Project {
  id: string;
  title: string;
  category: Exclude<Category, 'all'>;
  /** One line used on cards. */
  description: string;
  /** Short framing line for the case-study hero. */
  headline: string;
  role: string;
  market: string;
  platform: string;
  status: string;
  /** What the business is (observed from the live site, or supplied by Abdullah). */
  business: string;
  challenge: string;
  summary: string;
  built: { title: string; body: string }[];
  outcome?: { value: string; label: string };
  stack: string[];
  url?: string;
  secondUrl?: string;
  secondLabel?: string;
  /** Screens shown on the 3D devices: real captures, or labelled interface illustrations. */
  screens: Screen[];
  illustrative?: boolean;
  visual: 'tcg' | 'wovenaa' | 'techlink' | 'news' | 'gym' | 'insurance' | 'agency' | 'social' | 'clips';
  /** Soft tint behind the devices on cards and case-study heroes. */
  tint: string;
}

const cap = (slug: string, label?: string): Screen => ({ desktop: `/assets/previews/${slug}-desktop.jpg`, mobile: `/assets/previews/${slug}-mobile.jpg`, label });
const ill = (slug: string): Screen => ({ desktop: `/assets/illustrations/${slug}-desktop.jpg`, mobile: `/assets/illustrations/${slug}-mobile.jpg` });

export const projects: Project[] = [
  {
    id: 'the-tcg-plug', title: 'The TCG Plug', category: 'commerce',
    description: 'Two Shopify storefronts for a growing trading-card business.',
    headline: 'Two storefronts. One serious trading-card operation.',
    role: 'Shopify development and ongoing store management',
    market: 'Netherlands', platform: 'Shopify', status: 'Live storefronts',
    business: 'A Dutch trading-card business selling sealed Pokémon and One Piece products, with live "Rip & Ship" pack openings streamed on TikTok, Twitch and Whatnot.',
    challenge: 'Collectors buying sealed product and viewers joining live pack openings want different things, so the business runs two stores side by side, and both have to stay accurate and ready to sell every day.',
    summary: 'I build and manage both storefronts: a retail store for collectors and a dedicated shop for live pack openings. The TCG Plug stores I manage currently do €300,000 in monthly sales.',
    built: [
      { title: 'Retail storefront', body: 'Sealed Pokémon TCG, booster boxes, bundles, Elite Trainer Boxes, singles and accessories, organised so collectors find the right product fast.' },
      { title: 'Live-selling shop', body: 'A separate storefront built around Rip & Ship openings, linked from the retail store for viewers who buy during streams.' },
      { title: 'Daily store management', body: 'Products, collections, launches and fixes, handled continuously rather than as a one-off build.' },
      { title: 'Product presentation', body: 'Collections and product pages that show sealed product clearly and keep the catalogue tidy as it grows.' },
    ],
    outcome: { value: '€300k', label: 'monthly sales across the TCG Plug stores I manage' },
    stack: ['Shopify', 'Store management', 'E-commerce', 'Live selling'],
    url: 'https://www.thetcgplug.nl', secondUrl: 'https://thetcgplug.shop', secondLabel: 'Live shop',
    screens: [cap('tcg-nl', 'Retail store'), cap('tcg-shop', 'Live shop')], visual: 'tcg', tint: '#ECE9E3',
  },
  {
    id: 'pressvane', title: 'PressVane', category: 'automation',
    description: 'A news site with an AI agent that writes and publishes articles.',
    headline: 'From idea to published, without the copy-paste.',
    role: 'Website development and AI publishing integration',
    market: 'Online news', platform: 'Web platform + AI agent', status: 'Live website',
    business: 'A news publication covering World, Crypto, Tech, Business and Pakistan.',
    challenge: 'Publishing a steady stream of articles by hand means a lot of repeated steps between drafting a story and getting it live on the site.',
    summary: 'I built the news website and paired it with an AI agent that creates articles and publishes them. The workflow connects content generation directly with the place the story goes live.',
    built: [
      { title: 'News website', body: 'A publication with sections for World, Crypto, Tech, Business and Pakistan, and a front page built around top stories.' },
      { title: 'AI article generation', body: 'An agent that drafts articles ready for the site.' },
      { title: 'Automatic publishing', body: 'Generated articles are published straight to the site, with no manual upload step.' },
      { title: 'One connected workflow', body: 'Generation and publishing run as a single pipeline instead of separate tools.' },
    ],
    stack: ['Web development', 'AI agents', 'Publishing automation'],
    url: 'https://pressvane.com',
    screens: [cap('pressvane')], visual: 'news', tint: '#E9EBEF',
  },
  {
    id: 'wovenaa', title: 'Wovenaa', category: 'commerce',
    description: 'A Shopify store for woven bags, hats and natural textures.',
    headline: 'A softer side of commerce.',
    role: 'Shopify store development and management',
    market: 'Pakistan', platform: 'Shopify', status: 'Live storefront',
    business: 'A fashion and accessories brand selling woven straw and cotton bags and hats, priced in PKR, with brand copy built around craft and natural materials.',
    challenge: 'Handmade, textural products only sell online if the store lets the materials and craftsmanship come through on a screen.',
    summary: 'A Shopify storefront for a bags and accessories brand, where product presentation gives the woven materials room to speak.',
    built: [
      { title: 'Shopify storefront', body: 'A clean store built around large product imagery and calm layouts.' },
      { title: 'Collections', body: 'Bags and hats organised into collections that are easy to browse.' },
      { title: 'Responsive shopping', body: 'A layout that works as well on a phone as on a laptop.' },
      { title: 'Store management', body: 'Ongoing updates to products and collections.' },
    ],
    stack: ['Shopify', 'Fashion e-commerce', 'Store management'],
    url: 'https://wovenaa.com',
    screens: [cap('wovenaa')], visual: 'wovenaa', tint: '#EFE8DF',
  },
  {
    id: 'ahsantechlink', title: 'Ahsan Techlink', category: 'commerce',
    description: 'A Shopify store for CCTV, network and fibre testing equipment.',
    headline: 'Technical equipment, made easier to shop for.',
    role: 'Shopify storefront and web development',
    market: 'Pakistan (Lahore)', platform: 'Shopify', status: 'Live storefront',
    business: 'A Lahore-based equipment store selling Noyafa CCTV, network, fibre and electrical testers, with nationwide cash on delivery.',
    challenge: 'Testers and network tools come with specs and model numbers, and buyers need to compare them quickly and order with confidence.',
    summary: 'An equipment storefront for the Pakistan market that brings a technical catalogue into a clear shopping experience.',
    built: [
      { title: 'Technical catalogue', body: 'CCTV, network, fibre and electrical testers organised so buyers can find the right tool.' },
      { title: 'Shopify storefront', body: 'A store built for a specialist product range rather than a generic template.' },
      { title: 'Mobile shopping', body: 'A phone-friendly store for buyers ordering on the go.' },
      { title: 'Pakistan-focused store', body: 'A storefront built for buyers across Pakistan.' },
    ],
    stack: ['Shopify', 'Web development', 'Technical catalogue'],
    url: 'https://ahsantechlink.com',
    screens: [cap('ahsantechlink')], visual: 'techlink', tint: '#E6EAEE',
  },
  {
    id: 'zonyx', title: 'Zonyx Auto Insurance', category: 'development',
    description: 'A clear website for car, bike and van insurance in the UK.',
    headline: 'Making a complicated product feel clear.',
    role: 'Insurance website development',
    market: 'United Kingdom', platform: 'Website', status: 'Live website',
    business: 'A UK vehicle insurance business covering car, bike and van cover, with coverage comparison and tailored quotes.',
    challenge: 'Insurance is hard to explain. Visitors need to understand their cover options quickly and find a clear way to ask for a quote.',
    summary: 'A website that introduces the cover options and gives visitors a straightforward route toward a quote.',
    built: [
      { title: 'Cover pages', body: 'Car, bike and van cover presented in plain, scannable sections.' },
      { title: 'Clear navigation', body: 'A structure that gets visitors to the right type of cover quickly.' },
      { title: 'Quote journey', body: 'A route from reading about cover to asking for a quote.' },
      { title: 'Responsive build', body: 'Works across phones, tablets and desktops.' },
    ],
    stack: ['Web development', 'Responsive UI', 'Insurance'],
    url: 'https://www.zonyxautoinsurance.com',
    screens: [cap('zonyx')], visual: 'insurance', tint: '#E8ECEA',
  },
  {
    id: 'ikonnect', title: 'Ikonnect Service', category: 'development',
    description: 'The website for a data, AI and growth agency.',
    headline: 'A business, properly introduced.',
    role: 'Agency website development',
    market: 'Digital agency', platform: 'Website', status: 'Live website',
    business: 'A digital agency offering data engineering, AI agents, web development, marketing, social media management and lead generation.',
    challenge: 'An agency with many services needs one site that explains all of them without turning into a wall of text.',
    summary: 'An agency website that brings data engineering, AI agents, web development and marketing services together in one digital presence.',
    built: [
      { title: 'Agency website', body: 'A complete site for presenting the agency and its work.' },
      { title: 'Service presentation', body: 'Each service explained clearly and in the same voice.' },
      { title: 'Responsive layouts', body: 'Built to read well on every screen size.' },
      { title: 'Enquiry flow', body: 'A clear path for prospective clients to get in touch.' },
    ],
    stack: ['Web development', 'Agency', 'AI services'],
    url: 'https://www.ikonnectservice.com',
    screens: [cap('ikonnect')], visual: 'agency', tint: '#EEE9E8',
  },
  {
    id: 'gym-management', title: 'Gym Access System', category: 'development',
    description: 'Fingerprint check-in, door access and membership tracking in one system.',
    headline: 'Software that decides who walks through the door.',
    role: 'Full-stack gym management and access control',
    market: 'Private system', platform: 'Full-stack web + access hardware', status: 'Live system · private',
    business: 'A gym that needed check-in, door access, membership status and member messaging to work as one flow.',
    challenge: 'When check-in, the door and membership records live in separate places, expired members get in and active members get stuck at the door.',
    summary: 'A live management system built around the complete member journey. Fingerprint check-in, door access, membership expiry and automatic messages work together in one flow.',
    built: [
      { title: 'Fingerprint check-in', body: 'Members check in with a fingerprint at the door.' },
      { title: 'Door access control', body: 'The door only opens for members whose membership is active.' },
      { title: 'Membership expiry tracking', body: 'Expiry dates are tracked so access ends on time.' },
      { title: 'Automatic messages', body: 'Member messages go out automatically as part of the same flow.' },
    ],
    stack: ['Full-stack', 'Access control', 'Automation'],
    screens: [ill('gym')], illustrative: true, visual: 'gym', tint: '#E7EAF3',
  },
  {
    id: 'social-agent', title: 'Social Publishing Agent', category: 'automation',
    description: 'Writes social posts and publishes them on its own.',
    headline: 'The post gets written, and then it gets published.',
    role: 'Social content generation and publishing automation',
    market: 'Automation', platform: 'AI agent + social platforms', status: 'Automation',
    business: 'A workflow for businesses that need a steady stream of social posts without someone writing and posting each one.',
    challenge: 'Posting consistently means the same steps every day: write, format, schedule, publish. That routine work is exactly what slips first.',
    summary: 'An automated workflow that takes social content from creation through publishing, removing the repeated manual steps between an idea and a live post.',
    built: [
      { title: 'Post creation', body: 'The agent writes the post.' },
      { title: 'Connected publishing', body: 'Posts go out to the connected social platforms automatically.' },
      { title: 'End-to-end workflow', body: 'Creation and publishing run as one pipeline.' },
      { title: 'No manual posting', body: 'The routine copy-paste-publish step is gone.' },
    ],
    stack: ['AI agents', 'Social automation', 'Workflows'],
    screens: [ill('social')], illustrative: true, visual: 'social', tint: '#ECE8F1',
  },
  {
    id: 'stream-clips', title: 'Stream Clipping Pipeline', category: 'automation',
    description: 'Watches live streams, cuts the highlights and posts them.',
    headline: 'A long stream goes in. Short clips come out.',
    role: 'Stream clipping, social publishing and YouTube automation',
    market: 'Automation', platform: 'Video automation', status: 'Automation',
    business: 'A pipeline for creators whose best moments are buried inside hours of live stream.',
    challenge: 'Finding, cutting and posting highlights from long streams takes hours of scrubbing through footage after every broadcast.',
    summary: 'An automation that watches live streams, finds the highlights, cuts them into clips and publishes them to social platforms, including YouTube automation.',
    built: [
      { title: 'Stream monitoring', body: 'The pipeline watches live streams as they happen.' },
      { title: 'Highlight detection', body: 'It finds the moments worth clipping.' },
      { title: 'Automatic cutting', body: 'Highlights are cut into short clips.' },
      { title: 'Publishing', body: 'Clips are posted to social platforms, with YouTube automation built in.' },
    ],
    stack: ['Video automation', 'AI workflows', 'YouTube'],
    screens: [ill('clips')], illustrative: true, visual: 'clips', tint: '#E9E7EE',
  },
];

export const projectById = (id: string) => projects.find(p => p.id === id);

/** Every image the 3D devices use, preloaded during boot so nothing pops in. */
export const allScreenImages = Array.from(new Set(projects.flatMap(p => p.screens.flatMap(s => [s.desktop, s.mobile]))));

/** Hero stage rotation: the live sites first. */
export const heroProjects = ['the-tcg-plug', 'pressvane', 'wovenaa', 'zonyx', 'ahsantechlink', 'ikonnect'];

export const services = [
  {
    title: 'Shopify stores',
    body: 'Store setup, theme development and the day-to-day running of a store: products, collections, launches and fixes.',
    points: ['Store builds and theme work', 'Ongoing store management', 'Product and collection pages', 'Live-selling storefronts'],
  },
  {
    title: 'Websites and web apps',
    body: 'Business websites and full-stack applications with React, Node.js, Express and MongoDB, including systems that talk to hardware.',
    points: ['React, Node.js, Express, MongoDB', 'Business and agency websites', 'Access control and member systems', 'Fast, responsive interfaces'],
  },
  {
    title: 'AI automation',
    body: 'Agents and workflows that generate articles, social posts and video clips, then publish them without someone pressing the button.',
    points: ['Article generation and publishing', 'Social post automation', 'Stream highlight clipping', 'YouTube automation'],
  },
];

export const process = [
  { title: 'Understand', body: 'What the business sells, who buys, and where time or sales are being lost.' },
  { title: 'Build', body: 'The store, site or system, in small pieces you can see working early.' },
  { title: 'Launch', body: 'Live on your domain, tested on phones and desktops.' },
  { title: 'Run and improve', body: 'Ongoing management and automation, so it keeps working after launch.' },
];
