/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { MainLayout } from './components/layout/MainLayout';
import { SplashScreen } from './features/splash/SplashScreen';
import { Dashboard } from './features/dashboard/Dashboard';
import { SingleProduct } from './features/single/SingleProduct';
import { BatchGeneration } from './pages/BatchGeneration';
import { HistoryPage } from './pages/HistoryPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SplashScreen />} />
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/single" element={<SingleProduct />} />
          <Route path="/batch" element={<BatchGeneration />} />
          <Route path="/history" element={<HistoryPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
