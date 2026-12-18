import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { SimulationProvider } from '@/context/SimulationContext.jsx';
import { AppShell } from '@/components/layout/AppShell.jsx';
import { TooltipProvider } from '@/components/ui/tooltip';
import { SimulationPage } from '@/pages/SimulationPage.jsx';
import { SetupPage } from '@/pages/SetupPage.jsx';
import { TrainingPage } from '@/pages/TrainingPage.jsx';
import { AnalyticsPage } from '@/pages/AnalyticsPage.jsx';

export default function App() {
  return (
    <TooltipProvider delayDuration={200}>
      <SimulationProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<SimulationPage />} />
            <Route path="/setup" element={<SetupPage />} />
            <Route path="/training" element={<TrainingPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/dashboard" element={<Navigate to="/analytics" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </SimulationProvider>
    </TooltipProvider>
  );
}
