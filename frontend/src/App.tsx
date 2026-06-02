import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout         from './components/Layout';
import Inbox          from './pages/Inbox';
import TicketDetail   from './pages/TicketDetail';
import SubmitTicket   from './pages/SubmitTicket';
import AgentDashboard from './pages/AgentDashboard';
import Analytics      from './pages/Analytics';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index          element={<Inbox />} />
          <Route path="tickets/:id" element={<TicketDetail />} />
          <Route path="submit"      element={<SubmitTicket />} />
          <Route path="dashboard"   element={<AgentDashboard />} />
          <Route path="analytics"   element={<Analytics />} />
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
