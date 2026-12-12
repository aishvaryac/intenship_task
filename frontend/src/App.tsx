import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthPanel } from './components/AuthPanel';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { AboutPage } from './pages/AboutPage';
import { AiChatPage } from './pages/AiChatPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DocumentsRagPage } from './pages/DocumentsRagPage';
import { LiveFeedPage } from './pages/LiveFeedPage';
import { MessagesPage } from './pages/MessagesPage';
import { SettingsPage } from './pages/SettingsPage';
import { TasksPage } from './pages/TasksPage';

function WorkspaceRoutes() {
  const [createModalOpen, setCreateModalOpen] = useState(false);

  return (
    <Layout onNewTaskClick={() => setCreateModalOpen(true)}>
      <Routes>
        <Route
          path="/"
          element={
            <TasksPage
              createModalOpen={createModalOpen}
              onCloseCreateModal={() => setCreateModalOpen(false)}
              onOpenCreateModal={() => setCreateModalOpen(true)}
            />
          }
        />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/ai" element={<AiChatPage />} />
        <Route path="/documents" element={<DocumentsRagPage />} />
        <Route path="/live" element={<LiveFeedPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/auth" element={<AuthPanel />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <WorkspaceRoutes />
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
