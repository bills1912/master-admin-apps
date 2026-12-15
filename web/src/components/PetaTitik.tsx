import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin, RotateCcw } from 'lucide-react';
import { Tombol } from './ui';

/**
 * Pemilih titik di peta (Leaflet): klik peta atau geser penanda. Menampilkan lingkaran radius
 * dan, bila ada, lingkaran putus-putus radius + kelonggaran GPS. Peta dasar: Google Hybrid (bawaan),
 * Google Satelit, OpenStreetMap.
 */
export function PetaTitik({ lat, lng, radius, toleransi, ubah, awal }: {
  lat: number; lng: number; radius: number; toleransi?: number;
  ubah: (lat: number, lng: number) => void;
  /** titik yang tersimpan di server — untuk tombol "Kembalikan" */
  awal?: { lat: number; lng: number };
}) {
  const wadah = useRef<HTMLDivElement>(null);
  const peta = useRef<L.Map | null>(null);
  const penanda = useRef<L.Marker | null>(null);
  const lingkaran = useRef<L.Circle | null>(null);
  const longgar = useRef<L.Circle | null>(null);
  const ubahRef = useRef(ubah);
  ubahRef.current = ubah;
  const [tempel, setTempel] = useState('');
  const [salahTempel, setSalahTempel] = useState(false);
  const sah = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  // buat peta sekali
  useEffect(() => {
    if (!wadah.current || peta.current) return;
    const titik: L.LatLngExpression = sah ? [lat, lng] : [1.7450041, 98.777413];
    const google = (lyrs: string) => L.tileLayer(`https://mt{s}.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`,
      { subdomains: ['0', '1', '2', '3'], maxZoom: 21, attribution: 'Citra © Google' });
    const dasar = {
      'Google Hybrid': google('y'),
      'Google Satelit': google('s'),
      OpenStreetMap: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }),
    };
    const m = L.map(wadah.current, { center: titik, zoom: 18, layers: [dasar['Google Hybrid']], attributionControl: true });
    L.control.layers(dasar, undefined, { position: 'topright' }).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);

    const ikon = L.divIcon({
      className: '',
      html: '<div style="width:30px;height:42px;transform:translate(-15px,-40px);filter:drop-shadow(0 3px 4px rgba(0,0,0,.35))"><svg viewBox="0 0 24 34" width="30" height="42"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 34 12 34s12-13.2 12-22.1C24 5.3 18.6 0 12 0z" fill="#0F5B78"/><circle cx="12" cy="12" r="4.6" fill="#fff"/></svg></div>',
      iconSize: [0, 0],
    });
    penanda.current = L.marker(titik, { draggable: true, icon: ikon, autoPan: true }).addTo(m);
    lingkaran.current = L.circle(titik, { radius, color: '#2B6CB0', weight: 2, fillOpacity: 0.12 }).addTo(m);
    longgar.current = L.circle(titik, { radius: radius + (toleransi ?? 0), color: '#2B6CB0', weight: 1.5, dashArray: '6 6', fill: false, interactive: false }).addTo(m);

    const pindah = (p: L.LatLng) => ubahRef.current(Number(p.lat.toFixed(7)), Number(p.lng.toFixed(7)));
    penanda.current.on('drag', (e) => { const p = (e.target as L.Marker).getLatLng(); lingkaran.current?.setLatLng(p); longgar.current?.setLatLng(p); });
    penanda.current.on('dragend', (e) => pindah((e.target as L.Marker).getLatLng()));
    m.on('click', (e: L.LeafletMouseEvent) => pindah(e.latlng));
    peta.current = m;
    // ukuran wadah bisa berubah saat animasi kartu selesai
    const t = setTimeout(() => m.invalidateSize(), 400);
    return () => { clearTimeout(t); m.remove(); peta.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ikuti perubahan nilai (dari klik peta, isian teks, atau tombol)
  useEffect(() => {
    if (!sah || !peta.current) return;
    const p = L.latLng(lat, lng);
    penanda.current?.setLatLng(p); lingkaran.current?.setLatLng(p); longgar.current?.setLatLng(p);
    if (!peta.current.getBounds().pad(-0.1).contains(p)) peta.current.panTo(p);
  }, [lat, lng, sah]);

  useEffect(() => {
    lingkaran.current?.setRadius(Math.max(radius || 0, 1));
    longgar.current?.setRadius(Math.max((radius || 0) + (toleransi ?? 0), 1));
    longgar.current?.setStyle({ opacity: toleransi ? 1 : 0 });
  }, [radius, toleransi]);

  const pusatkan = () => { if (sah && peta.current) peta.current.setView([lat, lng], Math.max(peta.current.getZoom(), 18)); };

  /** Terima "1.7450041, 98.777413", tautan Google Maps panjang (…/@1.74,98.77,… atau ?q=1.74,98.77). */
  const pakaiTempel = () => {
    const t = tempel.trim();
    const pola = [/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /[?&](?:q|query|ll|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/];
    for (const p of pola) {
      const m = t.match(p);
      if (m) {
        const a = Number(m[1]), b = Number(m[2]);
        if (Math.abs(a) <= 90 && Math.abs(b) <= 180) {
          ubah(Number(a.toFixed(7)), Number(b.toFixed(7))); setTempel(''); setSalahTempel(false);
          peta.current?.setView([a, b], 18);
          return;
        }
      }
    }
    setSalahTempel(true);
  };

  const berubah = awal && sah && (Math.abs(awal.lat - lat) > 1e-7 || Math.abs(awal.lng - lng) > 1e-7);
  const geser = awal && sah ? L.latLng(awal.lat, awal.lng).distanceTo(L.latLng(lat, lng)) : 0;

  return (
    <div>
      <div ref={wadah} className="isolate h-[420px] w-full overflow-hidden rounded-2xl border border-garis" style={{ cursor: 'crosshair' }} />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-tinta-2">
        <MapPin className="size-3.5 text-hutan" />
        <span className="font-mono text-tinta">{sah ? `${lat.toFixed(7)}, ${lng.toFixed(7)}` : 'Koordinat belum valid'}</span>
        {berubah && <span className="rounded-full bg-kuningan-muda px-2 py-0.5 font-semibold text-tinta">digeser {geser < 1000 ? `${geser.toFixed(0)} m` : `${(geser / 1000).toFixed(2)} km`} — belum disimpan</span>}
        <span className="ml-auto flex gap-2">
          <Tombol kecil varian="kedua" ikon={<Crosshair className="size-4" />} onClick={pusatkan}>Pusatkan</Tombol>
          {berubah && <Tombol kecil varian="kedua" ikon={<RotateCcw className="size-4" />} onClick={() => ubah(awal!.lat, awal!.lng)}>Kembalikan</Tombol>}
        </span>
      </div>
      <div className="mt-3 flex gap-2">
        <input value={tempel} onChange={(e) => { setTempel(e.target.value); setSalahTempel(false); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); pakaiTempel(); } }}
          placeholder="Tempel koordinat (mis. 1.7450041, 98.777413) atau tautan Google Maps panjang"
          className="h-10 min-w-0 flex-1 rounded-xl border border-garis bg-white px-3 text-sm outline-none focus:border-hutan focus:ring-4 focus:ring-hutan/10" />
        <Tombol kecil varian="kedua" disabled={!tempel.trim()} onClick={pakaiTempel}>Pakai</Tombol>
      </div>
      {salahTempel && <p className="mt-1 text-xs text-bata">Koordinat tidak terbaca. Di Google Maps: tekan lama titiknya, lalu salin angka seperti “1.7450041, 98.777413”. Tautan pendek maps.app.goo.gl tidak bisa dibaca.</p>}
    </div>
  );
}
