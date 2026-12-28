import { Link, useLocation } from 'react-router';
import { Logo } from '../components/design-system/Logo';
import Footer from '../components/Footer';
import SEO from '../components/SEO';
import { BRAND_CONFIG } from '../../config/brand';
import { pages, origin } from '../../../server/public-pages.js';

export default function TrustPage() {
  const path = useLocation().pathname.toLowerCase().replace(/\/$/, '');
  const [title, intro, first, body, second, details] = pages[path];
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO title={title} description={intro} canonical={origin + path} />
      <header className="flex justify-center py-4 border-b border-border"><Logo size="md" /></header>
      <main className="max-w-4xl mx-auto px-6 py-16 space-y-6 leading-relaxed">
        <h1 className="text-4xl font-bold text-primary">{title}</h1>
        <p>{intro}</p>
        <h2 className="text-2xl font-semibold">{first}</h2>
        <p>{body}</p>
        <h2 className="text-2xl font-semibold">{second}</h2>
        <p>{details}</p>
        <nav className="flex gap-6 flex-wrap underline">
          {path === '/contact' ? <a href={BRAND_CONFIG.supportWhatsappUrl}>Message us on WhatsApp</a> :
            <Link to="/contact">Contact CalebDeck</Link>}
          <Link to="/learn-more">Our journey</Link>
          <Link to="/privacy">Privacy policy</Link>
        </nav>
      </main>
      <Footer />
    </div>
  );
}
