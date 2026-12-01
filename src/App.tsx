import { Route, Routes } from 'react-router-dom';
import { Shell } from './ui';
import { Bosses, Dashboard, Quests } from './pages/Journey';
import { Achievements, Collectibles, Collections, World } from './pages/Collections';
import { Character, MapPage, Profiles, SettingsPage } from './pages/System';

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/bosses" element={<Bosses />} />
        <Route path="/quests" element={<Quests />} />
        <Route path="/world" element={<World />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/collections" element={<Collections />} />
        <Route path="/collectibles" element={<Collectibles />} />
        <Route path="/achievements" element={<Achievements />} />
        <Route path="/character" element={<Character />} />
        <Route path="/profiles" element={<Profiles />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Dashboard />} />
      </Routes>
    </Shell>
  );
}
