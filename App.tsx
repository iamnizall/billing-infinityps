
import React, { useState, useEffect, useMemo } from 'react';
import { PSUnit, PSStatus, HistoryRecord, RentalRecord, RentalType, CustomerProfile } from './types';
import PSUnitCard from './components/PSUnitCard';

type View = 'units' | 'rentals' | 'analytics' | 'setup';
type SortKey = 'timestamp' | 'duration' | 'cost';
type SortOrder = 'asc' | 'desc';

interface Notification {
  id: number;
  message: string;
  type: 'error' | 'success' | 'info';
}

const RENTAL_PACKAGES = {
  [RentalType.PS_ONLY]: [
    { label: '6 Hours', hours: 6, price: 25000 },
    { label: '12 Hours', hours: 12, price: 40000 },
    { label: '24 Hours', hours: 24, price: 70000 },
  ],
  [RentalType.PS_TV]: [
    { label: '6 Hours (+TV)', hours: 6, price: 35000 },
    { label: '12 Hours (+TV)', hours: 12, price: 60000 },
    { label: '24 Hours (+TV)', hours: 24, price: 110000 },
  ]
};

const Logo = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 60" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M30 15C21.7157 15 15 21.7157 15 30C15 38.2843 21.7157 45 30 45C34.1421 45 37.8921 43.3208 40.6066 40.6066L59.3934 19.3934C62.1079 16.6792 65.8579 15 70 15C78.2843 15 85 21.7157 85 30C85 38.2843 78.2843 45 70 45C65.8579 45 62.1079 43.3208 59.3934 40.6066L40.6066 19.3934C37.8921 16.6792 34.1421 15 30 15Z" 
      stroke="currentColor" 
      strokeWidth="8" 
      strokeLinecap="round"
    />
    <path d="M27 27L33 33M33 27L27 33" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M70 26L74 33H66L70 26Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

const App: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [hourlyRate, setHourlyRate] = useState(() => Number(localStorage.getItem('ps_rate')) || 5000);
  const [currentView, setCurrentView] = useState<View>('units');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  
  const [units, setUnits] = useState<PSUnit[]>(() => {
    const saved = localStorage.getItem('ps_units');
    return saved ? JSON.parse(saved) : Array.from({ length: 6 }, (_, i) => ({
      id: i + 1,
      name: `PS Unit ${i + 1}`,
      status: PSStatus.AVAILABLE,
      customerName: '',
      startTime: null,
      finishedAt: null,
      durationInMinutes: 0,
      remainingSeconds: 0,
      totalCost: 0,
    }));
  });

  const [rentals, setRentals] = useState<RentalRecord[]>(() => {
    const saved = localStorage.getItem('ps_rentals');
    return saved ? JSON.parse(saved) : [];
  });

  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    const saved = localStorage.getItem('ps_history');
    return saved ? JSON.parse(saved) : [];
  });

  const addNotify = (message: string, type: 'error' | 'success' | 'info' = 'info') => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => setNotifications(prev => prev.filter(n => n.id !== id)), 4000);
  };

  useEffect(() => {
    localStorage.setItem('ps_history', JSON.stringify(history));
    localStorage.setItem('ps_rentals', JSON.stringify(rentals));
    localStorage.setItem('ps_rate', hourlyRate.toString());
    localStorage.setItem('ps_units', JSON.stringify(units));
  }, [history, rentals, hourlyRate, units]);

  useEffect(() => {
    if (theme === 'light') document.body.classList.add('light-theme');
    else document.body.classList.remove('light-theme');
  }, [theme]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setUnits((prevUnits) =>
        prevUnits.map((unit) => {
          if (unit.status === PSStatus.OCCUPIED && unit.remainingSeconds > 0) {
            const nextSeconds = Math.max(0, unit.remainingSeconds - 1);
            const totalSecondsInSession = unit.durationInMinutes * 60;
            const elapsedMinutes = (totalSecondsInSession - nextSeconds) / 60;
            const effectiveRate = unit.customHourlyRate ?? hourlyRate;
            const currentCost = Math.round(elapsedMinutes * (effectiveRate / 60));

            if (nextSeconds <= 0) {
              return { 
                ...unit, 
                remainingSeconds: 0, 
                status: PSStatus.FINISHED,
                finishedAt: now,
                totalCost: Math.round(unit.durationInMinutes * (effectiveRate / 60))
              };
            }
            return { ...unit, remainingSeconds: nextSeconds, totalCost: currentCost };
          }
          return unit;
        })
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [hourlyRate]);

  const handleStart = (id: number, minutes: number, customerName: string) => {
    setUnits((prev) => prev.map((u) => u.id === id ? { ...u, status: PSStatus.OCCUPIED, customerName, durationInMinutes: minutes, remainingSeconds: minutes * 60, startTime: Date.now(), finishedAt: null, totalCost: 0 } : u));
    addNotify(`Sesi ${customerName} dimulai!`, "success");
  };

  const handleStop = (id: number) => {
    setUnits((prev) => prev.map((u) => u.id === id ? { ...u, status: PSStatus.FINISHED, finishedAt: Date.now() } : u));
  };

  const handleResetUnit = (id: number) => {
    const unit = units.find((u) => u.id === id);
    if (unit) {
      const newRecord: HistoryRecord = {
        id: Math.random().toString(36).substr(2, 9),
        unitName: unit.name,
        customerName: unit.customerName,
        duration: unit.durationInMinutes,
        cost: unit.totalCost,
        timestamp: Date.now(),
      };
      setHistory((prev) => [newRecord, ...prev]);
      addNotify(`Pembayaran ${unit.customerName} tersimpan.`, "success");
    }
    setUnits((prev) => prev.map((u) => u.id === id ? { ...u, status: PSStatus.AVAILABLE, customerName: '', startTime: null, finishedAt: null, durationInMinutes: 0, remainingSeconds: 0, totalCost: 0 } : u));
  };

  const addRental = (customerName: string, address: string, type: RentalType, pkgIdx: number, discount: number = 0) => {
    const pkg = RENTAL_PACKAGES[type][pkgIdx];
    const newRental: RentalRecord = {
      id: Math.random().toString(36).substr(2, 9),
      customerName,
      address,
      type,
      packageName: pkg.label,
      startTime: Date.now(),
      endTime: Date.now() + pkg.hours * 3600000,
      basePrice: pkg.price,
      discount: discount,
      isCompleted: false,
    };
    setRentals([newRental, ...rentals]);
    addNotify(`Sewa ${customerName} diterbitkan!`, "success");
  };

  const updateRental = (id: string, updates: Partial<RentalRecord>) => {
    setRentals(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
    addNotify("Data sewa diperbarui.", "success");
  };

  const completeRental = (id: string, manualDiscount: number) => {
    const rental = rentals.find(r => r.id === id);
    if (rental) {
      const finalPrice = Math.max(0, rental.basePrice - rental.discount - manualDiscount);
      setHistory(prev => [{
        id: rental.id,
        unitName: `Sewa (${rental.packageName})`,
        customerName: rental.customerName,
        duration: Math.round((rental.endTime - rental.startTime) / 60000),
        cost: finalPrice,
        timestamp: Date.now(),
        discountApplied: rental.discount + manualDiscount
      }, ...prev]);
      setRentals(prev => prev.filter(r => r.id !== id));
      addNotify(`Item sewa ${rental.customerName} kembali.`, "info");
    }
  };

  const extendRental = (id: string, hours: number, extraCost: number) => {
    setRentals(prev => prev.map(r => r.id === id ? { ...r, endTime: r.endTime + hours * 3600000, basePrice: r.basePrice + extraCost } : r));
    addNotify(`Sewa ditambah ${hours} jam.`, "success");
  };

  const resetAllUnits = () => { 
    if (confirm("Reset seluruh Unit PS di Toko?")) { 
      setUnits(prev => prev.map(u => ({ ...u, status: PSStatus.AVAILABLE, customerName: '', startTime: null, finishedAt: null, durationInMinutes: 0, remainingSeconds: 0, totalCost: 0 }))); 
      addNotify("Semua unit direset.", "info"); 
    } 
  };
  
  const resetAllRentals = () => { 
    if (confirm("Hapus seluruh sewa luar aktif?")) { 
      setRentals([]); 
      addNotify("Semua sewa luar dihapus.", "info"); 
    } 
  };
  
  const resetHistory = () => { 
    if (confirm("Hapus seluruh riwayat transaksi?")) { 
      setHistory([]); 
      addNotify("Seluruh riwayat dibersihkan.", "error"); 
    } 
  };

  const updateUnitField = (id: number, field: keyof PSUnit, value: any) => {
    setUnits(prev => prev.map(u => u.id === id ? { ...u, [field]: value } : u));
  };

  const totalDailyRevenue = useMemo(() => history.reduce((acc, curr) => acc + curr.cost, 0), [history]);
  
  const customerStats = useMemo(() => {
    const stats: Record<string, CustomerProfile> = {};
    history.forEach(h => {
      if (!stats[h.customerName]) stats[h.customerName] = { name: h.customerName, totalSpend: 0, sessionsCount: 0, rentalsCount: 0 };
      stats[h.customerName].totalSpend += h.cost;
      if (h.unitName.includes('Sewa')) stats[h.customerName].rentalsCount++;
      else stats[h.customerName].sessionsCount++;
    });
    return Object.values(stats).sort((a, b) => b.totalSpend - a.totalSpend);
  }, [history]);

  const billingOverview = useMemo(() => {
    const shop = history.filter(h => !h.unitName.includes('Sewa')).reduce((acc, curr) => acc + curr.cost, 0);
    const rental = history.filter(h => h.unitName.includes('Sewa')).reduce((acc, curr) => acc + curr.cost, 0);
    return { shop, rental };
  }, [history]);

  return (
    <div className="min-h-screen px-4 py-6 md:p-8 lg:p-12 max-w-7xl mx-auto pb-64 flex flex-col gap-8">
      {/* Toast Notifications */}
      <div className="fixed top-6 right-6 left-6 md:left-auto md:w-80 z-[100] flex flex-col gap-3 pointer-events-none">
        {notifications.map(n => (
          <div key={n.id} className={`p-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-right-8 fade-in duration-300 border-2 pointer-events-auto ${n.type === 'error' ? 'bg-rose-500 border-rose-400 text-white' : n.type === 'success' ? 'bg-emerald-500 border-emerald-400 text-white' : 'bg-blue-600 border-blue-400 text-white'}`}>
             <div className="flex-1">
                <span className="text-xs font-black uppercase block opacity-60">{n.type}</span>
                <span className="text-sm font-bold">{n.message}</span>
             </div>
          </div>
        ))}
      </div>

      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-12 md:w-20 md:h-16 flex items-center justify-center">
             <Logo className="w-full h-full text-indigo-500" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight leading-none text-white">INFINITY</h1>
            <p className="text-sm font-light uppercase text-gray-400 tracking-[0.3em] mt-1">PLAYSTATION</p>
          </div>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="p-3 md:p-4 rounded-xl glass-morphism shadow-lg active:scale-90 transition-all">
             {theme === 'dark' ? <svg className="w-5 h-5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"/></svg> : <svg className="w-5 h-5 text-indigo-500" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/></svg>}
          </button>
          <div className="glass-morphism px-4 py-2 md:px-6 md:py-3 rounded-2xl flex-1 md:flex-none text-right border-l-4 border-emerald-500 shadow-lg">
            <span className="text-[8px] font-bold text-gray-500 block uppercase">Omzet Hari Ini</span>
            <span className="text-lg font-black text-emerald-500">Rp {totalDailyRevenue.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {currentView === 'units' && (
        <main className="flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-500">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Monitor Unit Toko</h2>
            <button onClick={resetAllUnits} className="text-[9px] font-black bg-rose-500/10 text-rose-500 px-4 py-2 rounded-full uppercase hover:bg-rose-500 hover:text-white transition-all shadow-md">Reset All Units</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {units.map(u => (
              <PSUnitCard key={u.id} unit={u} onStart={handleStart} onStop={handleStop} onReset={handleResetUnit} hourlyRate={hourlyRate} theme={theme} />
            ))}
          </div>
        </main>
      )}

      {currentView === 'rentals' && (
        <main className="flex flex-col gap-10 animate-in fade-in zoom-in-95 duration-500">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Sewa Unit Luar</h2>
            <button onClick={resetAllRentals} className="text-[9px] font-black bg-rose-500/10 text-rose-500 px-4 py-2 rounded-full uppercase hover:bg-rose-500 hover:text-white transition-all shadow-md">Bersihkan Kontrak</button>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
             <div className="lg:col-span-1 glass-morphism p-8 rounded-[2.5rem] shadow-xl self-start sticky top-12">
               <h3 className="font-bold mb-6 text-indigo-400">Terbitkan Kontrak Baru</h3>
               <RentalForm onAdd={addRental} />
             </div>
             <div className="lg:col-span-2 flex flex-col gap-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                   {rentals.map(r => (
                     <RentalCard key={r.id} rental={r} onComplete={completeRental} onExtend={extendRental} onUpdate={updateRental} />
                   ))}
                </div>
                {rentals.length === 0 && <div className="p-24 text-center glass-morphism rounded-[2.5rem] opacity-30 italic font-bold">Belum ada penyewaan luar aktif.</div>}
             </div>
          </div>
        </main>
      )}

      {currentView === 'analytics' && (
        <main className="flex flex-col gap-8 animate-in fade-in zoom-in-95 duration-500">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Pulse & Performance</h2>
            <button onClick={resetHistory} className="text-[9px] font-black bg-rose-500/10 text-rose-500 px-4 py-2 rounded-full uppercase hover:bg-rose-500 hover:text-white transition-all shadow-md">Wipe Data</button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
             <AnalyticMetric label="Shop Revenue" value={billingOverview.shop} color="blue" />
             <AnalyticMetric label="Rental Revenue" value={billingOverview.rental} color="indigo" />
             <AnalyticMetric label="Avg Charge" value={history.length ? Math.round(totalDailyRevenue/history.length) : 0} color="emerald" />
             <AnalyticMetric label="Unique Users" value={new Set(history.map(h => h.customerName)).size} color="purple" hideCurrency />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
             <div className="glass-morphism p-8 rounded-[2rem] shadow-xl">
               <h3 className="font-bold mb-8">Loyalty Leaderboard</h3>
               <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {customerStats.map((c, i) => (
                    <div key={i} className="flex justify-between items-center p-5 bg-white/5 rounded-[1.5rem] border border-white/5 hover:bg-indigo-500/5 transition-all">
                       <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-xl shadow-lg ${i===0 ? 'bg-yellow-400 text-black' : i===1 ? 'bg-gray-300 text-black' : i===2 ? 'bg-orange-400 text-white' : 'bg-white/10'}`}>{i+1}</div>
                          <div>
                            <p className="font-bold text-lg">{c.name}</p>
                            <p className="text-[9px] uppercase font-black text-gray-500">{c.sessionsCount} Main • {c.rentalsCount} Sewa</p>
                          </div>
                       </div>
                       <p className="font-black text-emerald-500 text-lg">Rp {c.totalSpend.toLocaleString()}</p>
                    </div>
                  ))}
                  {customerStats.length === 0 && <p className="text-center py-10 opacity-40">Belum ada riwayat transaksi.</p>}
               </div>
             </div>
             <div className="glass-morphism p-8 rounded-[2rem] shadow-xl">
               <h3 className="font-bold mb-8">Ledger Transaksi Terbaru</h3>
               <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {history.slice().reverse().map(h => (
                    <div key={h.id} className="flex justify-between items-center p-4 border-b border-white/5 hover:bg-white/5 transition-colors">
                      <div>
                        <p className="font-bold">{h.customerName}</p>
                        <p className="text-[9px] font-black text-gray-500 uppercase">{h.unitName} • {new Date(h.timestamp).toLocaleTimeString()}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-indigo-400">Rp {h.cost.toLocaleString()}</p>
                        {h.discountApplied ? <p className="text-[8px] text-rose-500 font-black">Disc: -{h.discountApplied.toLocaleString()}</p> : null}
                      </div>
                    </div>
                  ))}
                  {history.length === 0 && <p className="text-center py-10 opacity-40">Tidak ada log transaksi.</p>}
               </div>
             </div>
          </div>
        </main>
      )}

      {currentView === 'setup' && (
        <main className="flex flex-col gap-10 animate-in fade-in zoom-in-95 duration-500">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold">Global Configuration</h2>
            <button onClick={() => { if(confirm("HARD RESET?")) { localStorage.clear(); location.reload(); } }} className="text-[9px] font-black bg-rose-500 text-white px-4 py-2 rounded-full uppercase shadow-lg active:scale-95">Factory Reset</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <div className="glass-morphism p-10 rounded-[2.5rem] shadow-xl border-l-8 border-indigo-600">
                <h3 className="font-black text-lg mb-6">Tarif Global</h3>
                <div className="relative">
                   <span className="absolute left-6 top-1/2 -translate-y-1/2 font-black text-gray-500 text-2xl">Rp</span>
                   <input type="number" value={hourlyRate} onChange={e => setHourlyRate(Number(e.target.value))} className="w-full pl-16 pr-6 py-6 bg-white/5 border-2 border-white/5 rounded-[2rem] text-4xl font-black focus:border-indigo-500 outline-none transition-all shadow-inner" />
                </div>
             </div>
             <div className="glass-morphism p-10 rounded-[2.5rem] shadow-xl">
                <h3 className="font-black text-lg mb-6">Ganti Nama Unit</h3>
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                   {units.map(u => (
                     <div key={u.id} className="flex gap-4 items-center bg-white/5 p-4 rounded-2xl border border-white/5">
                        <span className="text-[10px] font-black text-indigo-500 w-10">#{u.id}</span>
                        <input type="text" value={u.name} onChange={e => updateUnitField(u.id, 'name', e.target.value)} className="flex-1 bg-transparent border-none font-black text-white focus:ring-0 text-sm" />
                     </div>
                   ))}
                </div>
             </div>
          </div>
        </main>
      )}

      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-md glass-morphism rounded-[2.5rem] p-2 flex justify-around items-center border-2 border-white/10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.8)] z-50">
        <NavButton active={currentView === 'units'} onClick={() => setCurrentView('units')} icon={<svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" /></svg>} label="Units" />
        <NavButton active={currentView === 'rentals'} onClick={() => setCurrentView('rentals')} icon={<svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M19 13H5v-2h14v2zM7 5h10v2H7V5zm12 14H5v-2h14v2z" /></svg>} label="Rent" />
        <NavButton active={currentView === 'analytics'} onClick={() => setCurrentView('analytics')} icon={<svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" /></svg>} label="Pulse" />
        <NavButton active={currentView === 'setup'} onClick={() => setCurrentView('setup')} icon={<svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" /></svg>} label="Config" />
      </nav>
    </div>
  );
};

const NavButton = ({ active, onClick, icon, label }: any) => (
  <button onClick={onClick} className={`flex-1 flex flex-col items-center py-3 rounded-3xl transition-all gap-1 ${active ? 'bg-indigo-600/30 text-indigo-400 font-black' : 'text-gray-500 hover:text-white'}`}>
    {icon}<span className="text-[9px] uppercase tracking-widest font-black">{label}</span>
  </button>
);

const AnalyticMetric = ({ label, value, color, hideCurrency }: any) => {
  const c: any = { blue: 'text-blue-500 border-l-blue-500', indigo: 'text-indigo-500 border-l-indigo-500', emerald: 'text-emerald-500 border-l-emerald-500', purple: 'text-purple-500 border-l-purple-500' };
  return (
    <div className={`glass-morphism p-6 rounded-3xl border-l-4 ${c[color]} shadow-xl`}>
      <span className="text-[9px] font-black uppercase text-gray-500 block mb-1">{label}</span>
      <span className={`text-xl font-black ${c[color].split(' ')[0]}`}>{!hideCurrency && 'Rp '}{value.toLocaleString()}</span>
    </div>
  );
};

const RentalForm = ({ onAdd }: any) => {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [type, setType] = useState(RentalType.PS_ONLY);
  const [pkgIdx, setPkgIdx] = useState(0);
  const [discount, setDiscount] = useState('0');

  return (
    <div className="space-y-5">
      <input type="text" placeholder="Nama Gamer" value={name} onChange={e => setName(e.target.value)} className="w-full px-6 py-4 rounded-2xl bg-white/5 border-2 border-white/5 focus:border-indigo-500 outline-none font-bold text-sm" />
      <textarea placeholder="Alamat Pengiriman" value={address} onChange={e => setAddress(e.target.value)} className="w-full px-6 py-4 rounded-2xl bg-white/5 border-2 border-white/5 focus:border-indigo-500 outline-none font-bold text-sm h-32 resize-none" />
      
      <div className="space-y-2">
         <span className="text-[10px] font-black uppercase text-gray-500 px-2">Pilih Paket</span>
         <div className="flex gap-2">
            <button onClick={() => setType(RentalType.PS_ONLY)} className={`flex-1 py-3 text-[10px] font-black border-2 rounded-2xl ${type === RentalType.PS_ONLY ? 'bg-indigo-600 border-indigo-600' : 'border-white/5'}`}>PS ONLY</button>
            <button onClick={() => setType(RentalType.PS_TV)} className={`flex-1 py-3 text-[10px] font-black border-2 rounded-2xl ${type === RentalType.PS_TV ? 'bg-indigo-600 border-indigo-600' : 'border-white/5'}`}>PS + TV</button>
         </div>
         <div className="grid grid-cols-1 gap-2">
            {RENTAL_PACKAGES[type].map((p, i) => (
              <button key={i} onClick={() => setPkgIdx(i)} className={`w-full p-4 rounded-2xl border-2 flex justify-between items-center transition-all ${pkgIdx === i ? 'bg-indigo-500/20 border-indigo-500' : 'border-white/5'}`}>
                 <span className="font-black text-xs uppercase">{p.label}</span>
                 <span className="font-black text-emerald-500">Rp {(p.price/1000).toFixed(0)}k</span>
              </button>
            ))}
         </div>
      </div>

      <div className="space-y-2">
         <span className="text-[10px] font-black uppercase text-gray-500 px-2">Diskon Awal (Opsional)</span>
         <input type="number" placeholder="Nominal Diskon" value={discount} onChange={e => setDiscount(e.target.value)} className="w-full px-6 py-4 rounded-2xl bg-white/5 border-2 border-white/5 focus:border-emerald-500 outline-none font-bold text-sm" />
      </div>

      <button onClick={() => { onAdd(name, address, type, pkgIdx, Number(discount)); if(name && address) { setName(''); setAddress(''); setDiscount('0'); } }} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-5 rounded-[2rem] font-black uppercase tracking-widest text-xs">Terbitkan Kontrak</button>
    </div>
  );
};

const RentalCard = ({ rental, onComplete, onExtend, onUpdate }: any) => {
  const [showComplete, setShowComplete] = useState(false);
  const [showExtend, setShowExtend] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showDiscount, setShowDiscount] = useState(false);
  
  const [editName, setEditName] = useState(rental.customerName);
  const [editAddress, setEditAddress] = useState(rental.address);
  const [editType, setEditType] = useState(rental.type);
  const [discountValue, setDiscountValue] = useState(rental.discount.toString());

  const [finalSettlementDiscount, setFinalSettlementDiscount] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const diff = rental.endTime - now;
  const isExpiringSoon = diff > 0 && diff < 3600000; // Under 1 hour

  const getLeftText = () => {
    if (diff <= 0) return "EXPIRED";
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    return `${h}j ${m}m ${s}s`;
  };

  const handleUpdate = () => {
    onUpdate(rental.id, { 
      customerName: editName, 
      address: editAddress,
      type: editType,
      packageName: RENTAL_PACKAGES[editType][0].label
    });
    setShowEdit(false);
  };

  const handleApplyDiscount = (val?: number) => {
    const finalVal = val !== undefined ? val : Number(discountValue);
    onUpdate(rental.id, { discount: finalVal });
    setDiscountValue(finalVal.toString());
    setShowDiscount(false);
  };

  return (
    <div className={`glass-morphism p-6 rounded-[2.5rem] border-2 relative overflow-hidden h-full flex flex-col justify-between group shadow-xl transition-all duration-300 ${isExpiringSoon ? 'border-amber-500 animate-pulse' : 'border-white/5'}`}>
       {isExpiringSoon && (
         <div className="absolute top-0 right-0 bg-amber-500 text-black px-4 py-1 rounded-bl-2xl font-black text-[9px] uppercase tracking-tighter z-10">
           Closing In
         </div>
       )}
       
       <div className="space-y-4">
          <div className="flex justify-between items-start gap-4">
             <div className="max-w-[65%]">
                <h4 className="text-xl font-black text-indigo-400 truncate">{rental.customerName}</h4>
                <p className="text-[9px] font-bold text-gray-500 italic mb-2 line-clamp-2 leading-tight">{rental.address}</p>
                <div className="flex gap-1 flex-wrap">
                  <span className="text-[8px] bg-white/10 px-2 py-1 rounded-full font-black uppercase tracking-wider">{rental.packageName}</span>
                  {rental.discount > 0 && (
                    <span className="text-[8px] bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded-full font-black uppercase tracking-wider">Disc: Rp {rental.discount.toLocaleString()}</span>
                  )}
                </div>
             </div>
             <div className="text-right shrink-0">
                <span className="text-[8px] font-black uppercase text-gray-500 block">Biaya</span>
                <span className="font-black text-emerald-500 text-lg">Rp {(rental.basePrice - rental.discount).toLocaleString()}</span>
             </div>
          </div>
          <div className={`bg-black/30 p-5 rounded-[1.5rem] border text-center shadow-inner transition-colors ${isExpiringSoon ? 'border-amber-500/50' : 'border-white/10'}`}>
             <span className={`text-2xl font-mono font-black ${diff <= 0 ? 'text-rose-500' : (isExpiringSoon ? 'text-amber-500' : 'text-blue-500')}`}>{getLeftText()}</span>
             <p className="text-[8px] font-black uppercase text-gray-500 mt-1">Sisa Waktu Sewa</p>
          </div>
       </div>

       <div className="flex gap-2 mt-6">
          <button onClick={() => setShowEdit(true)} className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all" title="Edit Data">
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
          </button>
          <button onClick={() => setShowDiscount(true)} className="p-3 bg-emerald-500/10 hover:bg-emerald-500/20 rounded-2xl transition-all" title="Diskon">
            <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </button>
          <button onClick={() => setShowExtend(true)} className="flex-1 py-4 bg-white/5 text-[10px] font-black uppercase rounded-2xl border border-white/10">Extend</button>
          <button onClick={() => setShowComplete(true)} className="flex-1 py-4 bg-rose-500/10 text-rose-500 text-[10px] font-black uppercase rounded-2xl border border-rose-500/20">Return</button>
       </div>

       {showDiscount && (
         <div className="absolute inset-0 z-50 bg-emerald-950/95 backdrop-blur-xl p-6 flex flex-col justify-center animate-in fade-in">
            <h4 className="text-xl font-black mb-1 text-emerald-400">Atur Diskon</h4>
            <p className="text-[9px] text-emerald-200/50 mb-6 uppercase font-black">Pilih nominal atau ketik angka</p>
            
            <div className="grid grid-cols-2 gap-2 mb-4">
               {[5000, 10000, 20000, 50000].map(val => (
                 <button key={val} onClick={() => handleApplyDiscount(val)} className="py-3 bg-emerald-800/40 border border-emerald-500/30 rounded-xl font-black text-[10px] text-white hover:bg-emerald-600 transition-all">
                   Rp {val/1000}k
                 </button>
               ))}
            </div>

            <div className="relative mb-6">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-emerald-400">Rp</span>
              <input type="number" value={discountValue} onChange={e => setDiscountValue(e.target.value)} className="w-full bg-white/5 border-2 border-emerald-500/30 rounded-2xl p-4 pl-10 text-white font-black outline-none focus:border-emerald-500" />
            </div>

            <div className="flex gap-2">
               <button onClick={() => setShowDiscount(false)} className="flex-1 py-4 rounded-xl bg-white/10 font-black text-[10px] uppercase text-white">Batal</button>
               <button onClick={() => handleApplyDiscount()} className="flex-1 py-4 rounded-xl bg-emerald-600 font-black text-[10px] uppercase text-white shadow-lg shadow-emerald-900">Terapkan</button>
            </div>
         </div>
       )}

       {showEdit && (
         <div className="absolute inset-0 z-40 bg-black/95 backdrop-blur-xl p-6 flex flex-col justify-center animate-in fade-in">
            <h4 className="text-xl font-black mb-4">Edit Data Sewa</h4>
            <div className="space-y-3 mb-6">
              <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm" placeholder="Nama" />
              <textarea value={editAddress} onChange={e => setEditAddress(e.target.value)} className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-sm h-20" placeholder="Alamat" />
              <div className="flex gap-2">
                 <button onClick={() => setEditType(RentalType.PS_ONLY)} className={`flex-1 py-2 text-[8px] font-black border rounded-lg ${editType === RentalType.PS_ONLY ? 'bg-indigo-600 border-indigo-600' : 'border-white/10'}`}>PS ONLY</button>
                 <button onClick={() => setEditType(RentalType.PS_TV)} className={`flex-1 py-2 text-[8px] font-black border rounded-lg ${editType === RentalType.PS_TV ? 'bg-indigo-600 border-indigo-600' : 'border-white/10'}`}>PS + TV</button>
              </div>
            </div>
            <div className="flex gap-2">
               <button onClick={() => setShowEdit(false)} className="flex-1 py-3 rounded-xl bg-white/10 font-black text-[10px] uppercase">Batal</button>
               <button onClick={handleUpdate} className="flex-1 py-3 rounded-xl bg-indigo-600 font-black text-[10px] uppercase">Simpan</button>
            </div>
         </div>
       )}

       {showComplete && (
         <div className="absolute inset-0 z-10 bg-black/95 backdrop-blur-xl p-8 flex flex-col justify-center animate-in zoom-in-95">
            <h4 className="text-xl font-black mb-1">Final Settlement</h4>
            <p className="text-[9px] text-gray-400 mb-6 uppercase font-black">Potongan Tambahan Saat Pengembalian?</p>
            <input type="number" placeholder="Diskon Ekstra (Rp)" value={finalSettlementDiscount} onChange={e => setFinalSettlementDiscount(e.target.value)} className="bg-white/5 border-2 border-white/10 rounded-2xl p-4 text-white font-black mb-6 outline-none focus:border-emerald-500" />
            <div className="flex gap-2">
               <button onClick={() => setShowComplete(false)} className="flex-1 py-4 rounded-xl bg-white/10 font-black text-[10px] uppercase">Batal</button>
               <button onClick={() => onComplete(rental.id, Number(finalSettlementDiscount))} className="flex-1 py-4 rounded-xl bg-emerald-600 font-black text-[10px] uppercase shadow-lg shadow-emerald-900/40">Finish</button>
            </div>
         </div>
       )}

       {showExtend && (
         <div className="absolute inset-0 z-10 bg-indigo-900/95 backdrop-blur-xl p-6 flex flex-col justify-center animate-in slide-in-from-top-4">
            <h4 className="text-lg font-black mb-6 text-white text-center">Tambah Durasi</h4>
            <div className="space-y-2 mb-6">
               {[6, 12, 24].map(h => {
                 const extra = h === 6 ? 15000 : (h === 12 ? 25000 : 50000);
                 return (
                   <button key={h} onClick={() => { onExtend(rental.id, h, extra); setShowExtend(false); }} className="w-full p-4 rounded-xl bg-white/10 flex justify-between items-center border border-white/10">
                      <span className="font-bold text-xs">+{h} Jam</span>
                      <span className="font-black text-xs text-emerald-400">Rp {extra.toLocaleString()}</span>
                   </button>
                 );
               })}
            </div>
            <button onClick={() => setShowExtend(false)} className="py-4 rounded-xl bg-white/10 font-black text-[10px] uppercase text-white">Tutup</button>
         </div>
       )}
    </div>
  );
};

export default App;
