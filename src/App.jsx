import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import SocialProof from './components/SocialProof';
import AbandonedCartReminder from './components/AbandonedCartReminder';
import BottomNav from './components/BottomNav';
import GlobalScrollObserver from './components/GlobalScrollObserver';
import PromoBar from './components/PromoBar';
import ContactIconSprite from './components/ContactIconSprite';
import FloatingContactDock from './components/FloatingContactDock';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <GlobalScrollObserver />
      <ContactIconSprite />
      <div id="top-anchor" tabIndex={-1} style={{ outline: 'none' }} />
      <div className="scroll-progress-bar" aria-hidden="true" />
      <PromoBar />
      <Navbar />
      <CartDrawer />
      <SocialProof />
      <AbandonedCartReminder />
      <FloatingContactDock />
      <main style={{ minHeight: '60vh' }}>
        <Outlet />
      </main>
      <Footer />
      <BottomNav />
    </>
  );
}
