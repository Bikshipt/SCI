import { NavLink, useNavigate } from 'react-router-dom';

const navItems = [
  { name: 'Dashboard', path: '/', icon: 'dashboard' },
  { name: 'Risk Map', path: '/risk-map', icon: 'public' },
  { name: 'Region Deep Dive', path: '/region/CA', icon: 'hub' },
  { name: 'History', path: '/history', icon: 'trending_up' },
  { name: 'Alerts', path: '/alerts', icon: 'notifications_active' },
  { name: 'Scenario Simulator', path: '/simulator', icon: 'science' },
  { name: 'System Health', path: '/system-health', icon: 'monitor_heart' },
  { name: 'API Access', path: '/api-access', icon: 'terminal' },
];

export function Sidebar() {
  const navigate = useNavigate();

  return (
    <aside className="hidden md:flex flex-col h-screen w-64 left-0 fixed border-r border-[#3b494c]/10 bg-[#1a1c20]/80 backdrop-blur-lg z-50">
      <div className="p-6 flex flex-col gap-1">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary-container flex items-center justify-center">
            <span
              className="material-symbols-outlined text-on-primary-container"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              shield
            </span>
          </div>
          <span className="text-lg font-bold text-[#e2e2e8] font-headline tracking-tight">
            SCI Sentinel
          </span>
        </div>
        <span className="text-[10px] uppercase tracking-[0.2em] text-on-surface-variant font-medium">
          US Societal Intelligence
        </span>
      </div>
      <nav className="flex-1 px-4 mt-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `py-3 px-6 flex items-center gap-3 transition-colors cursor-pointer duration-200 ${
                isActive
                  ? 'text-[#00e5ff] bg-[#00e5ff]/5 border-r-4 border-[#00e5ff] rounded-l-lg'
                  : 'text-[#bac9cc] hover:bg-[#333539] hover:text-[#e2e2e8] rounded-lg hover:translate-x-1'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className="material-symbols-outlined"
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
                >
                  {item.icon}
                </span>
                <span className="font-body text-sm font-medium">{item.name}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="p-6 space-y-4 border-t border-[#3b494c]/10">
        <button
          type="button"
          onClick={() => navigate('/simulator')}
          className="w-full bg-[#00e5ff] text-[#001f24] py-3 px-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:shadow-[0_0_15px_rgba(0,229,255,0.4)] transition-all active:scale-95"
        >
          <span className="material-symbols-outlined text-sm">bolt</span>
          Simulate Crisis
        </button>
        <div className="pt-4 border-t border-outline-variant/20 space-y-1">
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="text-[#bac9cc] py-2 px-4 flex items-center gap-3 hover:text-[#e2e2e8] transition-colors cursor-pointer text-sm"
          >
            <span className="material-symbols-outlined text-sm">code</span>
            Source
          </a>
          <NavLink
            to="/api-access"
            className="text-[#bac9cc] py-2 px-4 flex items-center gap-3 hover:text-[#e2e2e8] transition-colors cursor-pointer text-sm"
          >
            <span className="material-symbols-outlined text-sm">help_outline</span>
            API docs
          </NavLink>
        </div>
      </div>
    </aside>
  );
}
