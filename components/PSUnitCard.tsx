
import React, { useState, useEffect } from 'react';
import { PSUnit, PSStatus } from '../types';

interface PSUnitCardProps {
  unit: PSUnit;
  onStart: (id: number, minutes: number, customerName: string) => void;
  onStop: (id: number) => void;
  onReset: (id: number) => void;
  hourlyRate: number;
  theme: 'dark' | 'light';
}

const PSUnitCard: React.FC<PSUnitCardProps> = ({ unit, onStart, onStop, onReset, hourlyRate, theme }) => {
  const [customMinutes, setCustomMinutes] = useState<string>('60');
  const [customerNameInput, setCustomerNameInput] = useState<string>('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [nameError, setNameError] = useState(false);

  const effectiveHourlyRate = unit.customHourlyRate ?? hourlyRate;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusConfig = () => {
    switch (unit.status) {
      case PSStatus.AVAILABLE:
        return { text: 'Ready', colorClass: 'text-emerald-500', bgClass: 'bg-emerald-500/10', borderClass: 'border-emerald-500' };
      case PSStatus.OCCUPIED:
        return { text: 'Playing', colorClass: 'text-blue-500', bgClass: 'bg-blue-500/10', borderClass: 'border-blue-500' };
      case PSStatus.FINISHED:
        return { text: 'Time Up', colorClass: 'text-rose-500', bgClass: 'bg-rose-500/10', borderClass: 'border-rose-500' };
      default:
        return { text: '?', colorClass: 'text-gray-500', bgClass: 'bg-gray-500/10', borderClass: 'border-gray-500' };
    }
  };

  const status = getStatusConfig();

  const handleStartSession = (mins: number) => {
    if (!customerNameInput.trim()) {
      setNameError(true);
      return;
    }
    setNameError(false);
    onStart(unit.id, mins, customerNameInput);
    setCustomerNameInput('');
  };

  return (
    <div className={`glass-morphism rounded-[2.5rem] p-6 border-2 transition-all duration-500 shadow-xl relative overflow-hidden ${status.borderClass} ${unit.status === PSStatus.OCCUPIED ? 'ring-4 ring-blue-500/10' : ''}`}>
      
      {/* Finish Overlay */}
      {unit.status === PSStatus.FINISHED && (
        <div className="absolute inset-0 z-30 bg-rose-600/95 backdrop-blur-xl flex flex-col items-center justify-center p-8 text-white animate-in zoom-in-95">
          <h4 className="text-3xl font-black mb-1">Selesai!</h4>
          <p className="text-rose-100 font-bold text-sm mb-6 uppercase tracking-widest">{unit.customerName}</p>
          <div className="w-full bg-white/10 p-5 rounded-3xl border border-white/10 mb-8 text-center">
            <span className="text-[10px] font-black uppercase opacity-60 block mb-1">Tagihan Akhir</span>
            <span className="text-3xl font-black">Rp {unit.totalCost.toLocaleString()}</span>
          </div>
          <button onClick={() => onReset(unit.id)} className="w-full bg-white text-rose-600 py-5 rounded-[2rem] font-black text-xs uppercase tracking-widest shadow-2xl active:scale-95 transition-all">Selesaikan Bill</button>
        </div>
      )}

      {/* Stop Confirmation */}
      {showConfirm && (
        <div className="absolute inset-0 z-20 bg-black/90 backdrop-blur-2xl flex flex-col items-center justify-center p-8 animate-in fade-in">
          <p className="text-white font-black mb-8 text-center">Hentikan sesi lebih awal?</p>
          <div className="flex flex-col w-full gap-3">
             <button onClick={() => { onStop(unit.id); setShowConfirm(false); }} className="w-full bg-rose-600 text-white font-black py-4 rounded-2xl active:scale-95">Ya, Berhenti</button>
             <button onClick={() => setShowConfirm(false)} className="w-full bg-white/10 text-white font-bold py-4 rounded-2xl">Batal</button>
          </div>
        </div>
      )}

      <div className="flex justify-between items-start mb-6">
        <div>
          <h3 key={unit.status} className={`text-2xl font-black tracking-tight text-white transition-all duration-700 animate-in slide-in-from-left-2`}>
            {unit.name}
          </h3>
          <span className={`text-[9px] px-3 py-1 rounded-full border mt-2 inline-block font-black uppercase ${status.bgClass} ${status.colorClass} border-current/20`}>
            {status.text}
          </span>
          {unit.status !== PSStatus.AVAILABLE && (
            <p className="text-xs font-black text-gray-400 mt-3 truncate">Gamer: <span className="text-indigo-400">{unit.customerName}</span></p>
          )}
        </div>
        <div className="text-right">
           <span className="text-[8px] font-black text-gray-500 uppercase block">Rate</span>
           <span className="text-lg font-black text-indigo-500">Rp {(effectiveHourlyRate/1000).toFixed(0)}k<span className="text-[10px]">/j</span></span>
        </div>
      </div>

      <div className="bg-black/40 rounded-[2rem] py-8 text-center border border-white/5 mb-6 shadow-inner">
         <span className={`text-4xl font-mono font-black ${status.colorClass}`}>{formatTime(unit.remainingSeconds)}</span>
         <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest mt-2">Sisa Waktu</p>
      </div>

      {unit.status === PSStatus.AVAILABLE && (
        <div className="space-y-4">
           <input 
            type="text" 
            placeholder="Nama Gamer..." 
            value={customerNameInput} 
            onChange={e => {
              setCustomerNameInput(e.target.value);
              if (e.target.value.trim()) setNameError(false);
            }} 
            className={`w-full px-5 py-4 rounded-2xl bg-white/5 border-2 text-sm font-bold focus:ring-4 focus:ring-indigo-500/20 outline-none transition-all ${nameError ? 'border-rose-500 bg-rose-500/5 animate-pulse' : 'border-white/5 focus:border-indigo-500'}`} 
           />
           <div className="grid grid-cols-3 gap-2">
              {[30, 60, 120].map(m => (
                <button 
                  key={m} 
                  disabled={!customerNameInput.trim()}
                  onClick={() => handleStartSession(m)} 
                  className={`py-3 text-[10px] font-black border rounded-xl transition-all uppercase ${customerNameInput.trim() ? 'bg-white/5 border-white/10 hover:bg-indigo-500/20' : 'opacity-30 border-transparent cursor-not-allowed'}`}>
                  {m >= 60 ? `${m/60} Jam` : `${m}m`}
                </button>
              ))}
           </div>
           <div className="flex gap-2">
              <input type="number" value={customMinutes} onChange={e => setCustomMinutes(e.target.value)} className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs font-black" />
              <button 
                disabled={!customerNameInput.trim()}
                onClick={() => handleStartSession(parseInt(customMinutes))} 
                className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase shadow-lg transition-all ${customerNameInput.trim() ? 'bg-indigo-600 text-white active:scale-95' : 'bg-gray-700 text-gray-500 cursor-not-allowed'}`}>
                Start
              </button>
           </div>
        </div>
      )}

      {unit.status === PSStatus.OCCUPIED && (
        <div className="space-y-4">
           <div className="flex justify-between items-center bg-indigo-500/5 p-4 rounded-2xl border border-indigo-500/10">
              <span className="text-[9px] font-black text-gray-500 uppercase">Billing Saat Ini</span>
              <span className="font-black text-white">Rp {unit.totalCost.toLocaleString()}</span>
           </div>
           <button onClick={() => setShowConfirm(true)} className="w-full py-4 bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-2xl text-[10px] font-black uppercase hover:bg-rose-500 hover:text-white transition-all shadow-lg">End Session</button>
        </div>
      )}
    </div>
  );
};

export default PSUnitCard;
