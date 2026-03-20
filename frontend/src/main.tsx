import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

localStorage.removeItem('app-storage');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
