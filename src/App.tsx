/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { User } from './types';
import { Login } from './components/Login';
import { CoordinatorDashboard } from './components/CoordinatorDashboard';
import { LecturerDashboard } from './components/LecturerDashboard';

export default function App() {
  const [user, setUser] = useState<User | null>(null);

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  if (user.role === 'coordinator') {
    return <CoordinatorDashboard user={user} onUpdateUser={setUser} onLogout={() => setUser(null)} />;
  }

  return <LecturerDashboard user={user} onUpdateUser={setUser} onLogout={() => setUser(null)} />;
}
