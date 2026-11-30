import React, { useState, useEffect, useCallback } from 'react';
import { fetchManagerStats } from '../../services/api';
import Dashboard from '../dashboard/Dashboard';

export default function ManagerOverview({
  token,
  onNavigateTab,
  onSwitchToPOS,
  user,
}) {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStats = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchManagerStats(token);
      setStats(data);
    } catch (err) {
      setError(err.message || 'Failed to load manager statistics');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <Dashboard
      user={user}
      stats={stats}
      isLoading={isLoading}
      onRefresh={loadStats}
      onSwitchToPOS={onSwitchToPOS}
      onNavigateTab={onNavigateTab}
    />
  );
}
