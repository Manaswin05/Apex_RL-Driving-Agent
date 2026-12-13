import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { SimulationPage } from './pages/SimulationPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<SimulationPage />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
