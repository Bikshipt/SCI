/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { Dashboard } from './components/Dashboard';
import { ScenarioSimulator } from './components/ScenarioSimulator';
import { RiskMap } from './components/RiskMap';
import { ApiAccess } from './components/ApiAccess';
import { TrendsAnalysis } from './components/TrendsAnalysis';
import { GlobalClusters } from './components/GlobalClusters';
import { IncidentReport } from './components/IncidentReport';
import { SystemHealth } from './components/SystemHealth';

function AppContent() {
  return (
    <div className="flex h-screen w-full bg-background text-on-surface overflow-hidden">
      <Sidebar />
      <main className="flex-1 md:ml-64 flex flex-col overflow-hidden relative">
        <TopNav />
        <div className="flex-1 overflow-y-auto overflow-x-hidden relative flex flex-col">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/simulator" element={<ScenarioSimulator />} />
            <Route path="/risk-map" element={<RiskMap />} />
            <Route path="/history" element={<TrendsAnalysis />} />
            <Route path="/alerts" element={<IncidentReport />} />
            <Route path="/region/:state" element={<GlobalClusters />} />
            <Route path="/region" element={<Navigate to="/region/CA" replace />} />
            <Route path="/system-health" element={<SystemHealth />} />
            <Route path="/api-access" element={<ApiAccess />} />
            {/* Legacy aliases kept for any lingering bookmarks. */}
            <Route path="/trends" element={<Navigate to="/history" replace />} />
            <Route path="/incident" element={<Navigate to="/alerts" replace />} />
            <Route path="/clusters" element={<Navigate to="/region/CA" replace />} />
            <Route path="/health" element={<Navigate to="/system-health" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
