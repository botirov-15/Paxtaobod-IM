import React from 'react';
import ReactDOM from 'react-dom/client';
import WebApp from '@twa-dev/sdk';
import App from './App';
import './styles.css';
WebApp.ready(); WebApp.expand(); WebApp.setHeaderColor('#F6F3E9'); WebApp.setBackgroundColor('#F6F3E9');
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);