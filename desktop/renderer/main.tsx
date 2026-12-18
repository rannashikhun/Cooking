import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';
import { DesktopApp } from './DesktopApp';
import './desktop.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <DesktopApp />
  </ErrorBoundary>
);
