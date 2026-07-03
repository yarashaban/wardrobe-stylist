// React entry point — mounts the App component into index.html's #root div.
import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/playfair-display'; // editorial display serif
import '@fontsource-variable/jost';             // geometric body sans
import './dev-mock.js';                         // no-op inside Electron
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);
