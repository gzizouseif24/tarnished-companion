import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Shell } from './ui';
import { Bosses, Dashboard, Quests } from './pages/Journey';
import { Achievements, Items, Places } from './pages/Collections';
import { Character, Profiles, SettingsPage } from './pages/System';

/** Old URLs from earlier versions keep working. */
function Redirect({ to, param }: { to: string; param?: [string, string] }) {
  const { search } = useLocation();
  const q = new URLSearchParams(search);
  if (param && q.get(param[0])) { q.set(param[1], q.get(param[0])!); q.delete(param[0]); }
  const qs = q.toString();
  return <Navigate replace to={to + (qs ? `?${qs}` : '')} />;
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/bosses" element={<Bosses />} />
        <Route path="/quests" element={<Quests />} />
        <Route path="/places" element={<Places />} />
        <Route path="/items" element={<Items />} />
        <Route path="/achievements" element={<Achievements />} />
        <Route path="/character" element={<Character />} />
        <Route path="/profiles" element={<Profiles />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/world" element={<Redirect to="/places" />} />
        <Route path="/collections" element={<Redirect to="/items" param={['tab', 'cat']} />} />
        <Route path="/collectibles" element={<Redirect to="/items" param={['kind', 'cat']} />} />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
    </Shell>
  );
}
