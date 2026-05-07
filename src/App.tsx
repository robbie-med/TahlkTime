import { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Users, 
  UserPlus, 
  Play, 
  Pause, 
  RotateCcw, 
  Plus, 
  X,
  PieChart as PieChartIcon,
  Timer as TimerIcon,
  Mic2,
  MicOff
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  Tooltip,
  Legend
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function formatTime(ms: number) {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / 1000 / 60) % 60);
  const hours = Math.floor(ms / 1000 / 3600);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// --- Types ---
interface Participant {
  id: string;
  name: string;
  lastName: string;
  color: string;
  gender: 'male' | 'female';
  role: 'resident' | 'intern' | 'med student' | 'admin';
  totalTime: number; // in milliseconds
  active?: boolean;
}

type Tab = 'tracker' | 'analytics';

const COLORS = [
  '#3b82f6', // blue
  '#ef4444', // red
  '#10b981', // emerald
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
];

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('tracker');
  const [participants, setParticipants] = useState<Participant[]>([
    { id: '1', name: 'Sarah Hansen', lastName: 'Hansen', color: '#6366f1', gender: 'female', role: 'admin', totalTime: 0 },
    { id: '2', name: 'James Miller', lastName: 'Miller', color: '#10b981', gender: 'male', role: 'resident', totalTime: 0 },
    { id: '3', name: 'Tina Lopez', lastName: 'Lopez', color: '#f59e0b', gender: 'female', role: 'intern', totalTime: 0 },
    { id: '4', name: 'David Wu', lastName: 'Wu', color: '#f43f5e', gender: 'male', role: 'med student', totalTime: 0 },
  ]);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [sessionDuration, setSessionDuration] = useState(0); // Actual meeting wall clock
  const [isPaused, setIsPaused] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<'male' | 'female'>('female');
  const [newRole, setNewRole] = useState<'resident' | 'intern' | 'med student' | 'admin'>('med student');

  // Use refs for the timer loop to avoid state staleness and frequent re-renders
  const lastTickRef = useRef<number | null>(null);
  const requestRef = useRef<number | null>(null);

  const tick = (time: number) => {
    if (lastTickRef.current !== null && !isPaused) {
      const delta = time - lastTickRef.current;
      
      // Update session clock
      setSessionDuration(prev => prev + delta);

      // Update speaker clock if someone is active
      if (activeSpeakerId) {
        setParticipants(prev => 
          prev.map(p => 
            p.id === activeSpeakerId 
              ? { ...p, totalTime: p.totalTime + delta }
              : p
          )
        );
      }
    }
    lastTickRef.current = time;
    requestRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    requestRef.current = requestAnimationFrame(tick);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [activeSpeakerId, isPaused]);

  const toggleSpeaker = (id: string) => {
    if (isPaused) setIsPaused(false);
    setActiveSpeakerId(prev => (prev === id ? null : id));
  };

  const handleReset = () => {
    if (confirm('Reset all talk times and meeting clock?')) {
      setParticipants(prev => prev.map(p => ({ ...p, totalTime: 0 })));
      setSessionDuration(0);
      setActiveSpeakerId(null);
      setIsPaused(true);
    }
  };

  const addParticipant = () => {
    if (!newName.trim()) return;
    const parts = newName.trim().split(' ');
    const lastName = parts.length > 1 ? parts[parts.length - 1] : parts[0];
    
    const newParticipant: Participant = {
      id: Math.random().toString(36).substr(2, 9),
      name: newName,
      lastName,
      color: COLORS[participants.length % COLORS.length],
      gender: newGender,
      role: newRole,
      totalTime: 0,
    };
    setParticipants([...participants, newParticipant]);
    setNewName('');
    setIsAdding(false);
  };

  const updateParticipantRole = (id: string, role: Participant['role']) => {
    setParticipants(prev => prev.map(p => p.id === id ? { ...p, role } : p));
  };

  const updateParticipantGender = (id: string, gender: Participant['gender']) => {
    setParticipants(prev => prev.map(p => p.id === id ? { ...p, gender } : p));
  };

  const exportData = () => {
    const data = {
      sessionDate: new Date().toISOString(),
      meetingClock: sessionDuration,
      totalTalkDuration: totalMeetingTime,
      participants: participants.map(({ id, name, lastName, gender, role, totalTime }) => ({
        id, name, lastName, gender, role, totalTime,
        percentage: totalMeetingTime > 0 ? (totalTime / totalMeetingTime) * 100 : 0
      }))
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `talktime-session-${new Date().getTime()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const removeParticipant = (id: string) => {
    if (activeSpeakerId === id) setActiveSpeakerId(null);
    setParticipants(prev => prev.filter(p => p.id !== id));
  };

  const totalMeetingTime = participants.reduce((acc, p) => acc + p.totalTime, 0);

  const chartData = useMemo(() => {
    return participants.filter(p => p.totalTime > 0);
  }, [participants]);

  return (
    <div className="h-screen bg-slate-50 flex flex-col font-sans overflow-hidden">
      {/* Top Header Bar */}
      <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          {!isPaused ? (
            <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
          ) : (
            <div className="w-3 h-3 bg-slate-200 rounded-full"></div>
          )}
          <div>
            <h1 className="text-lg font-semibold text-slate-800 tracking-tight">TalkTime Session</h1>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
              Live Tracker &bull; {sessionDuration > 0 ? 'In Progress' : 'Ready'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-12">
          <nav className="flex items-center bg-slate-100 p-1 rounded-xl shrink-0">
            <button 
              onClick={() => setActiveTab('tracker')}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest transition-all",
                activeTab === 'tracker' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              Tracker
            </button>
            <button 
              onClick={() => setActiveTab('analytics')}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest transition-all",
                activeTab === 'analytics' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              Analytics
            </button>
          </nav>

          <div className="text-right">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Meeting Clock</p>
            <p className="text-2xl font-mono font-light text-slate-700 tabular-nums">
              {formatTime(sessionDuration)}
            </p>
          </div>
          <div className="flex items-center gap-3">
             <button 
                onClick={() => setIsPaused(!isPaused)}
                className={cn(
                  "px-6 py-2.5 rounded-lg text-sm font-medium transition-all active:scale-95",
                  isPaused 
                    ? "bg-slate-900 text-white hover:bg-slate-800" 
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                )}
              >
                {isPaused ? "Start Tracking" : "Pause Tracking"}
              </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex overflow-hidden p-8 gap-8">
        {activeTab === 'tracker' ? (
          <div className="flex-1 flex flex-col gap-8 overflow-hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Speaker Grid</h2>
              <div className="flex items-center gap-3">
                <span className="text-[10px] bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-full font-bold uppercase tracking-tighter shadow-sm border border-emerald-100">
                  {participants.filter(p => !p.totalTime).length} Silent
                </span>
                <span className="text-[10px] bg-indigo-50 text-indigo-600 px-3 py-1.5 rounded-full font-bold uppercase tracking-tighter shadow-sm border border-indigo-100">
                  Tap Name to Toggle Speaker
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-4 pb-12">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6">
                <AnimatePresence mode="popLayout">
                  {participants.map((p) => {
                    const isActive = activeSpeakerId === p.id && !isPaused;
                    const percentage = totalMeetingTime > 0 ? (p.totalTime / totalMeetingTime) * 100 : 0;

                    return (
                      <motion.div
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        key={p.id}
                        className="flex flex-col gap-3 items-center"
                      >
                        {/* Compact Oval Card */}
                        <div 
                          onClick={() => toggleSpeaker(p.id)}
                          className={cn(
                            "w-full h-32 rounded-[2.5rem] p-4 transition-all duration-300 relative cursor-pointer border-2 shadow-sm flex flex-col items-center justify-center gap-1 group",
                            isActive 
                              ? "bg-white border-indigo-500 shadow-indigo-100 ring-4 ring-indigo-500/5 translate-y-[-4px]" 
                              : "bg-white border-slate-100 hover:border-slate-300 hover:shadow-md"
                          )}
                        >
                          <div 
                            className="absolute inset-0 rounded-[2.5rem] opacity-5 transition-opacity pointer-events-none"
                            style={{ backgroundColor: p.color }}
                          />
                          
                          <div className="text-center overflow-hidden w-full px-2">
                            <span className={cn(
                              "font-display font-bold text-lg block truncate",
                              isActive ? "text-indigo-600" : "text-slate-800"
                            )}>
                              {p.lastName}
                            </span>
                            <span className="font-mono text-xs text-slate-400 font-medium tracking-tighter">
                              {formatTime(p.totalTime)}
                            </span>
                          </div>

                          {isActive && (
                            <motion.div 
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ repeat: Infinity, duration: 1.5 }}
                              className="mt-1"
                            >
                              <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full" />
                            </motion.div>
                          )}

                          <button 
                            onClick={(e) => { e.stopPropagation(); removeParticipant(p.id); }}
                            className="absolute top-3 right-6 p-2 rounded-full text-slate-300 hover:text-red-500 hover:bg-red-50 transition-all active:scale-90 z-10"
                          >
                            <X size={14} strokeWidth={2.5} />
                          </button>
                        </div>

                        {/* Metadata Tags */}
                        <div className="flex flex-wrap justify-center gap-1.5">
                          {/* Role Tag */}
                          <button 
                            onClick={() => {
                              const roles: Participant['role'][] = ['admin', 'resident', 'intern', 'med student'];
                              const next = roles[(roles.indexOf(p.role) + 1) % roles.length];
                              updateParticipantRole(p.id, next);
                            }}
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all active:scale-95",
                              p.role === 'admin' ? "bg-purple-50 text-purple-600 border border-purple-100" :
                              p.role === 'resident' ? "bg-blue-50 text-blue-600 border border-blue-100" :
                              p.role === 'intern' ? "bg-amber-50 text-amber-600 border border-amber-100" :
                              "bg-slate-50 text-slate-500 border border-slate-100"
                            )}
                          >
                            {p.role}
                          </button>

                          {/* Gender Tag */}
                          <button 
                             onClick={() => updateParticipantGender(p.id, p.gender === 'male' ? 'female' : 'male')}
                             className={cn(
                               "px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider transition-all active:scale-95",
                               p.gender === 'female' ? "bg-rose-50 text-rose-600 border border-rose-100" : "bg-cyan-50 text-cyan-600 border border-cyan-100"
                             )}
                          >
                            {p.gender[0]}
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {/* Add Participant Card */}
                <button 
                  onClick={() => setIsAdding(true)}
                  className="w-full h-32 rounded-[2.5rem] border-2 border-dashed border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all flex flex-col items-center justify-center gap-2 group"
                >
                  <div className="p-2 bg-slate-100 rounded-full text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-200 transition-all">
                    <Plus size={16} />
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Add Member</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col gap-8 overflow-hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Distribution Analysis</h2>
              <button 
                onClick={exportData}
                className="flex items-center gap-2 px-6 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg active:scale-95"
              >
                Export JSON
              </button>
            </div>

            <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-8 overflow-y-auto pr-4 pb-12">
              {/* Proportional Overview */}
              <div className="bg-white border border-slate-200 rounded-2xl p-8 flex flex-col shadow-sm h-fit">
                <h3 className="text-sm font-bold text-slate-800 mb-6">Individual Proportions</h3>
                <div className="relative h-12 w-full flex rounded-full overflow-hidden mb-12 border border-slate-200 shadow-inner bg-slate-50">
                  {participants.map((p) => {
                    const percentage = totalMeetingTime > 0 ? (p.totalTime / totalMeetingTime) * 100 : 0;
                    if (percentage === 0) return null;
                    return (
                      <div 
                        key={p.id}
                        className="h-full transition-all duration-700 border-r border-white/20 last:border-0" 
                        style={{ width: `${percentage}%`, backgroundColor: p.color }}
                      />
                    );
                  })}
                  {totalMeetingTime === 0 && (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-300 font-bold uppercase tracking-widest italic">
                      Waiting for data...
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  {participants.sort((a,b) => b.totalTime - a.totalTime).map(p => {
                    const percentage = totalMeetingTime > 0 ? (p.totalTime / totalMeetingTime) * 100 : 0;
                    return (
                      <div key={p.id} className="flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }}></div>
                          <span className="text-sm font-medium text-slate-700 capitalize">{p.name}</span>
                          <span className="text-[10px] font-bold text-slate-300 uppercase">{p.role}</span>
                        </div>
                        <div className="flex items-baseline gap-4">
                          <span className="text-sm font-bold text-slate-800 font-mono italic">{percentage.toFixed(1)}%</span>
                          <span className="text-xs text-slate-400 font-mono w-16 text-right tabular-nums">{formatTime(p.totalTime)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Group Metadata Breakdowns */}
              <div className="space-y-8 h-fit">
                {/* Role Breakdown */}
                <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 mb-6">Breakdown by Role</h3>
                  <div className="space-y-4">
                    {['admin', 'resident', 'intern', 'med student'].map(role => {
                      const roleParticipants = participants.filter(p => p.role === role);
                      const roleTime = roleParticipants.reduce((acc, p) => acc + p.totalTime, 0);
                      const percentage = totalMeetingTime > 0 ? (roleTime / totalMeetingTime) * 100 : 0;
                      
                      return (
                        <div key={role} className="space-y-2">
                          <div className="flex justify-between items-baseline mb-1">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{role}</span>
                            <span className="text-xs font-mono font-bold text-slate-800">{percentage.toFixed(0)}%</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-50 rounded-full overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              className="h-full bg-indigo-500" 
                            />
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-300">
                             <span>{roleParticipants.length} people</span>
                             <span>{formatTime(roleTime)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Gender Breakdown */}
                <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 mb-6">Breakdown by Gender</h3>
                  <div className="flex gap-4">
                    {['male', 'female'].map(gender => {
                      const genderParticipants = participants.filter(p => p.gender === gender);
                      const genderTime = genderParticipants.reduce((acc, p) => acc + p.totalTime, 0);
                      const percentage = totalMeetingTime > 0 ? (genderTime / totalMeetingTime) * 100 : 0;
                      
                      return (
                        <div key={gender} className="flex-1 p-4 rounded-xl bg-slate-50 flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mb-2">{gender}</span>
                          <span className="text-3xl font-mono font-light text-slate-800">{percentage.toFixed(0)}%</span>
                          <div className="text-[10px] text-slate-400 mt-1">{formatTime(genderTime)}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Sub-Footer Controls */}
      <footer className="h-12 bg-white border-t border-slate-100 px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-6">
           <button 
              onClick={() => setIsAdding(true)}
              className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:text-indigo-600 transition-colors"
            >
              + Add Participant
            </button>
           <button 
              onClick={handleReset}
              className="text-[10px] font-bold text-slate-400 uppercase tracking-widest hover:text-red-500 transition-colors"
            >
              | &nbsp; Reset Counters
            </button>
        </div>
        <div className="text-[10px] font-medium text-slate-300 uppercase tracking-[0.2em]">
          TalkTime Dashboard &bull; #v2.1
        </div>
      </footer>

      {/* Modal - keeping original functionality but styling to theme */}
      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="bg-white rounded-2xl w-full max-w-md p-8 shadow-2xl border border-slate-200"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-800 tracking-tight">Add Member</h2>
                <button onClick={() => setIsAdding(false)} className="text-slate-300 hover:text-slate-900 transition-colors">
                  <X size={24} />
                </button>
              </div>
              
              <div className="space-y-6">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Member Full Name</label>
                  <input 
                    type="text"
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addParticipant()}
                    placeholder="e.g. Sarah Hansen"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Gender</label>
                    <select 
                      value={newGender}
                      onChange={(e) => setNewGender(e.target.value as any)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all font-bold text-xs uppercase"
                    >
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Role</label>
                    <select 
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as any)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 transition-all font-bold text-xs uppercase"
                    >
                      <option value="admin">Admin</option>
                      <option value="resident">Resident</option>
                      <option value="intern">Intern</option>
                      <option value="med student">Med Student</option>
                    </select>
                  </div>
                </div>
                
                <button 
                  onClick={addParticipant}
                  className="w-full py-4 bg-slate-900 text-white rounded-xl font-bold text-sm uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg active:scale-[0.98]"
                >
                  Join Meeting
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Small missing icon helper
function GroupIcon({ size, className }: { size?: number, className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
