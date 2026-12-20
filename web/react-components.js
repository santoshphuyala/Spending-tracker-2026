// This file is inserted into the existing bundle scope, where c is the JSX
// runtime and V is React. It is intentionally plain JS, not JSX.

const KharchaBackupPanel = () => {
  const fallback = {
    config: { enabled: false, interval: '24h', destination: 'auto', keep: 45 },
    status: 'Automatic backup is off',
    destination: '',
    capabilities: {},
  };
  const [state, setState] = V.useState(() => window.KharchaBackup?.getState?.() || fallback);
  const [error, setError] = V.useState('');
  V.useEffect(() => {
    let active = true;
    const api = window.KharchaBackup;
    if (!api) return undefined;
    const unsubscribe = api.subscribe((next) => { if (active) setState(next); });
    api.refresh().catch((reason) => { if (active) setError(String(reason?.message || reason)); });
    return () => { active = false; if (typeof unsubscribe === 'function') unsubscribe(); };
  }, []);
  const update = (patch) => {
    setError('');
    window.KharchaBackup?.updateConfig(patch).catch((reason) => setError(String(reason?.message || reason)));
  };
  const perform = (callback) => {
    setError('');
    Promise.resolve(callback()).catch((reason) => setError(String(reason?.message || reason)));
  };
  const config = state.config || fallback.config;
  const capabilities = state.capabilities || {};
  const destinations = capabilities.desktop
    ? [{ value: 'native', label: 'Native sync folder' }, { value: 'downloads', label: 'Download' }]
    : capabilities.android
      ? [{ value: 'documents', label: 'Documents / Backups' }, { value: 'downloads', label: 'Download' }]
      : [{ value: 'downloads', label: 'Download' }];
  const last = state.lastBackupAt ? new Date(state.lastBackupAt).toLocaleString() : '';
  return c.jsxs('section', {
    className: 'kharcha-backup-panel',
    children: [
      c.jsx('div', { className: 'kharcha-backup-heading', children: 'Automatic backup' }),
      c.jsx('div', {
        className: 'kharcha-backup-warning',
        role: 'note',
        children: 'Backups are unencrypted JSON and contain financial data. The PIN does not encrypt them.',
      }),
      c.jsxs('label', {
        className: 'kharcha-backup-check',
        children: [
          c.jsx('input', {
            type: 'checkbox',
            checked: Boolean(config.enabled),
            onChange: (event) => update({ enabled: event.target.checked }),
          }),
          ' Enable automatic backup',
        ],
      }),
      c.jsxs('label', {
        className: 'kharcha-backup-field',
        children: [
          'Interval',
          c.jsxs('select', {
            value: config.interval,
            onChange: (event) => update({ interval: event.target.value }),
            children: [
              c.jsx('option', { key: '30m', value: '30m', children: 'Every 30 minutes' }),
              c.jsx('option', { key: '1h', value: '1h', children: 'Hourly' }),
              c.jsx('option', { key: '6h', value: '6h', children: 'Every 6 hours' }),
              c.jsx('option', { key: '24h', value: '24h', children: 'Daily' }),
            ],
          }),
        ],
      }),
      c.jsxs('label', {
        className: 'kharcha-backup-field',
        children: [
          'Destination',
          c.jsxs('select', {
            value: config.destination,
            onChange: (event) => update({ destination: event.target.value }),
            children: destinations.map((option) => c.jsx('option', {
              key: option.value,
              value: option.value,
              children: option.label,
            })),
          }),
        ],
      }),
      c.jsxs('div', {
        className: 'kharcha-backup-actions',
        children: [
          c.jsx('button', {
            type: 'button',
            disabled: state.busy || !capabilities.desktop,
            title: capabilities.desktop ? 'Choose a native sync folder' : 'Desktop only',
            onClick: () => perform(() => window.KharchaBackup.chooseFolder()),
            children: state.destination ? 'Change folder' : 'Choose folder',
          }),
          c.jsx('button', {
            type: 'button',
            disabled: state.busy || !capabilities.desktop || !state.destination,
            title: 'Forgets the desktop folder without deleting backups',
            onClick: () => perform(() => window.KharchaBackup.clearFolder()),
            children: 'Clear folder',
          }),
          c.jsx('button', {
            type: 'button',
            className: 'kharcha-backup-primary',
            disabled: state.busy,
            onClick: () => perform(() => window.KharchaBackup.runBackup({ manual: true })),
            children: state.busy ? 'Working…' : 'Back up now',
          }),
        ],
      }),
      c.jsx('div', {
        className: 'kharcha-backup-status',
        children: [
          state.status || 'Automatic backup is off',
          state.destination ? ` · ${state.destination}` : '',
          last ? ` · Last: ${last}` : '',
          state.partial ? ' · Some app-owned files were unavailable' : '',
          state.omittedHeavy ? ' · Heavy blobs omitted' : '',
        ],
      }),
      error ? c.jsx('div', { className: 'kharcha-backup-error', children: error }) : null,
      c.jsx('div', { className: 'kharcha-backup-credit', children: 'Developer & copyright © 2026 Santosh Phuyal' }),
    ],
  });
};

const KharchaAttribution = () => c.jsx('div', {
  className: 'kharcha-attribution',
  children: 'Developer & copyright © 2026 Santosh Phuyal. All rights reserved.',
});
