import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import WaqasWorkerDashboard from '../waqas_worker_dashboard.jsx';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <React.StrictMode>
    <WaqasWorkerDashboard />
  </React.StrictMode>
);
