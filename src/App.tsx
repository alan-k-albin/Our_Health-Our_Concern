import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { PrototypeBanner } from './components/common/PrototypeBanner';
import { Header } from './components/common/Header';
import { DemoDrawer } from './components/common/DemoDrawer';

const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })));
const Kiosk = lazy(() => import('./pages/Kiosk').then((m) => ({ default: m.Kiosk })));
const CardWallet = lazy(() => import('./pages/CardWallet').then((m) => ({ default: m.CardWallet })));
const DoctorConsole = lazy(() => import('./pages/DoctorConsole').then((m) => ({ default: m.DoctorConsole })));
const LabPortal = lazy(() => import('./pages/LabPortal').then((m) => ({ default: m.LabPortal })));
const RadiologyPortal = lazy(() => import('./pages/RadiologyPortal').then((m) => ({ default: m.RadiologyPortal })));
const PharmacyPortal = lazy(() => import('./pages/PharmacyPortal').then((m) => ({ default: m.PharmacyPortal })));
const AdminProof = lazy(() => import('./pages/AdminProof').then((m) => ({ default: m.AdminProof })));
const FloorMap = lazy(() => import('./pages/FloorMap').then((m) => ({ default: m.FloorMap })));

const AppLayout: React.FC = () => {
  const location = useLocation();

  // /kiosk is fullscreen with no global nav; /card is mobile-first with no desktop nav.
  const isKioskOrCard = location.pathname === '/kiosk' || location.pathname === '/card';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      {/* Persistent slim prototype banner */}
      <PrototypeBanner />
      
      {/* Global Navigation Header (Hidden on fullscreen Kiosk and mobile-first Card) */}
      {!isKioskOrCard && <Header />}

      {/* Main Content with Lazy Loading */}
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="flex items-center justify-center min-h-[50vh] text-slate-500 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
                <span>Loading CareReceipt...</span>
              </div>
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/kiosk" element={<Kiosk />} />
            <Route path="/card" element={<CardWallet />} />
            <Route path="/doctor" element={<DoctorConsole />} />
            <Route path="/lab" element={<LabPortal />} />
            <Route path="/radiology" element={<RadiologyPortal />} />
            <Route path="/pharmacy" element={<PharmacyPortal />} />
            <Route path="/admin-proof" element={<AdminProof />} />
            <Route path="/map" element={<FloorMap />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      {/* Single Demo Drawer available across every screen */}
      <DemoDrawer />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
};

export default App;
