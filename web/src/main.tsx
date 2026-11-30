import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/fraunces';
import './index.css';
import { ApiError } from './lib/api';
import { PenyediaSesi, useSesi } from './lib/sesi';
import { PenyediaNotif, Memuat } from './components/ui';
import Tata from './components/Tata';
import Pengaman from './components/Pengaman';
import Masuk from './pages/Masuk';
import Beranda from './pages/Beranda';
import { DaftarAplikasi, DetailAplikasi } from './pages/Aplikasi';
import { AkunKeamanan, Panduan, Riwayat, WajibGanti } from './pages/Lain';

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 1 } },
});

function Aplikasi() {
  const { user, siap } = useSesi();
  if (!siap) return <div className="grid min-h-svh place-items-center"><Memuat teks="Menyiapkan…" /></div>;
  if (!user) return <Masuk />;
  if (user.wajibGantiPassword) return <div className="animate-halaman"><WajibGanti /></div>;
  return (
    <div className="animate-halaman">
      <Routes>
        <Route element={<Tata />}>
          <Route index element={<Beranda />} />
          <Route path="aplikasi" element={<DaftarAplikasi />} />
          <Route path="aplikasi/:id" element={<DetailAplikasi />} />
          <Route path="akun" element={<AkunKeamanan />} />
          <Route path="riwayat" element={<Riwayat />} />
          <Route path="panduan" element={<Panduan />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Route>
      </Routes>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Pengaman>
          <PenyediaNotif>
            <PenyediaSesi>
              <Aplikasi />
            </PenyediaSesi>
          </PenyediaNotif>
        </Pengaman>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
