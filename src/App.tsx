import React from 'react';
import { AuthProvider } from './app/providers/AuthProvider';
import { ToastProvider } from './components/feedback/ToastProvider';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { AppRouter } from './app/router';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
