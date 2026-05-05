import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import './App.css';

const API = process.env.REACT_APP_API_URL || 'http://localhost:3001';

// ── Utilities ──────────────────────────────────────────────────────────────────
const api = axios.create({ baseURL: API });

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}
function fmtDuration(startIso) {
  if (!startIso) return '0m';
  const mins = Math.floor((Date.now() - new Date(startIso)) / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

const PLATFORM_ICONS = {
  youtube: '▶', tiktok: '♪', facebook: 'f', twitch: '◈', custom: '⚡'
};
const STATUS_COLOR = {
  active: '#22c55e', scheduled: '#f59e0b', stopped: '#6b7280',
  error: '#ef4444', reconnecting: '#3b82f6', starting: '#a855f7'
};

// ── Components ─────────────────────────────────────────────────────────────────

function StatusBadge({ status }) {
  return (
    <span className="badge" style={{ background: STATUS_COLOR[status] + '22', color: STATUS_COLOR[status], border: `1px solid ${STATUS_COLOR[status]}44` }}>
      {status === 'active' && <span className="pulse-dot" style={{ background: STATUS_COLOR[status] }} />}
      {status}
    </span>
  );
}

function StreamCard({ stream, onClick }) {
  const isActive = stream.status === 'active';
  return (
    <div className={`stream-card ${isActive ? 'stream-card--active' : ''}`} onClick={() => onClick(stream.id)}>
      <div className="stream-card__header">
        <span className="platform-icon">{PLATFORM_ICONS[stream.platform] || '⚡'}</span>
        <StatusBadge status={stream.status} />
      </div>
      <h3 className="stream-card__title">{stream.title}</h3>
      <div className="stream-card__meta">
        <span>{stream.playlist?.length || 0} video{stream.playlist?.length !== 1 ? 's' : ''}</span>
        {isActive && <span className="stream-card__duration">{fmtDuration(stream.startedAt)}</span>}
        {stream.status === 'scheduled' && <span>{fmtDate(stream.scheduledAt)}</span>}
      </div>
      <div className="stream-card__video">
        {stream.currentVideo && isActive ? `▶ ${stream.currentVideo}` : fmtDate(stream.createdAt)}
      </div>
    </div>
  );
}

function PlaylistEditor({ playlist, onChange }) {
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');

  const add = () => {
    if (!newName.trim() || !newUrl.trim()) return;
    onChange([...playlist, { id: Date.now(), name: newName.trim(), driveUrl: newUrl.trim() }]);
    setNewName(''); setNewUrl('');
  };

  const remove = (idx) => onChange(playlist.filter((_, i) => i !== idx));

  const move = (from, to) => {
    if (to < 0 || to >= playlist.length) return;
    const next = [...playlist];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };

  return (
    <div className="playlist-editor">
      <div className="playlist-editor__add">
        <input placeholder="Nama video" value={newName} onChange={e => setNewName(e.target.value)} className="input" />
        <input placeholder="Google Drive URL" value={newUrl} onChange={e => setNewUrl(e.target.value)} className="input" />
        <button className="btn btn--primary" onClick={add}>+ Tambah</button>
      </div>
      <div className="playlist-editor__list">
        {playlist.length === 0 && <p className="empty-hint">Belum ada video. Tambahkan URL Google Drive di atas.</p>}
        {playlist.map((v, i) => (
          <div key={v.id || i} className="playlist-item">
            <span className="playlist-item__num">{i + 1}</span>
            <div className="playlist-item__info">
              <span className="playlist-item__name">{v.name}</span>
              <span className="playlist-item__url">{v.driveUrl?.substring(0, 50)}...</span>
            </div>
            <div className="playlist-item__actions">
              <button onClick={() => move(i, i - 1)} disabled={i === 0} className="btn-icon" title="Naikan">↑</button>
              <button onClick={() => move(i, i + 1)} disabled={i === playlist.length - 1} className="btn-icon" title="Turunkan">↓</button>
              <button onClick={() => remove(i)} className="btn-icon btn-icon--danger" title="Hapus">✕</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CreateStreamModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    title: '', platform: 'youtube', streamKey: '', bitrate: 5000,
    scheduledAt: '', duration: '', showKey: false
  });
  const [playlist, setPlaylist] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.title) return setError('Judul stream wajib diisi');
    if (!form.streamKey) return setError('Stream key wajib diisi');
    if (playlist.length === 0) return setError('Minimal 1 video di playlist');
    setLoading(true); setError('');
    try {
      const payload = {
        title: form.title, platform: form.platform, streamKey: form.streamKey,
        bitrate: Number(form.bitrate), playlist,
        scheduledAt: form.scheduledAt || null,
        duration: form.duration ? Number(form.duration) : null
      };
      const { data } = await api.post('/api/streams', payload);
      onCreated(data);
      onClose();
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal__header">
          <h2>Buat Live Stream Baru</h2>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal__body">
          {error && <div className="alert alert--error">{error}</div>}

          <div className="form-section">
            <h3 className="form-section__title">📡 Pengaturan Stream</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Judul Stream</label>
                <input className="input" placeholder="Masukkan judul" value={form.title} onChange={e => set('title', e.target.value)} />
              </div>
              <div className="form-group">
                <label>Platform</label>
                <select className="input" value={form.platform} onChange={e => set('platform', e.target.value)}>
                  <option value="youtube">▶ YouTube</option>
                  <option value="tiktok">♪ TikTok</option>
                  <option value="facebook">f Facebook Live</option>
                  <option value="twitch">◈ Twitch</option>
                  <option value="custom">⚡ Custom RTMP</option>
                </select>
              </div>
              <div className="form-group form-group--full">
                <label>Stream Key {form.platform === 'custom' ? '(full RTMP URL)' : ''}</label>
                <div className="input-group">
                  <input className="input" type={form.showKey ? 'text' : 'password'} placeholder="Masukkan stream key" value={form.streamKey} onChange={e => set('streamKey', e.target.value)} />
                  <button className="btn-icon" onClick={() => set('showKey', !form.showKey)}>{form.showKey ? '🙈' : '👁'}</button>
                </div>
              </div>
              <div className="form-group">
                <label>Bitrate (kbps)</label>
                <input className="input" type="number" placeholder="5000" value={form.bitrate} onChange={e => set('bitrate', e.target.value)} />
                <span className="hint">Default: 5000 kbps (HD)</span>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3 className="form-section__title">📅 Jadwal (opsional)</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Mulai Otomatis</label>
                <input className="input" type="datetime-local" value={form.scheduledAt} onChange={e => set('scheduledAt', e.target.value)} />
                <span className="hint">Kosongkan untuk mulai sekarang</span>
              </div>
              <div className="form-group">
                <label>Durasi Maks (menit)</label>
                <input className="input" type="number" placeholder="cth: 120" value={form.duration} onChange={e => set('duration', e.target.value)} />
                <span className="hint">Kosongkan = loop selamanya</span>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h3 className="form-section__title">🎬 Playlist Video Google Drive</h3>
            <p className="section-desc">Tambahkan URL berbagi Google Drive. Pastikan file di-set "Anyone with the link can view".</p>
            <PlaylistEditor playlist={playlist} onChange={setPlaylist} />
          </div>
        </div>
        <div className="modal__footer">
          <button className="btn" onClick={onClose}>Batal</button>
          <button className="btn btn--primary" onClick={submit} disabled={loading}>
            {loading ? '⏳ Memulai...' : (form.scheduledAt ? '📅 Jadwalkan' : '🚀 Mulai Streaming')}
          </button>
        </div>
      </div>
    </div>
  );
}

function StreamDetail({ streamId, onClose, onRefresh }) {
  const [stream, setStream] = useState(null);
  const [logs, setLogs] = useState([]);
  const [stopDuration, setStopDuration] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchStream = useCallback(async () => {
    try {
      const { data } = await api.get(`/api/streams/${streamId}`);
      setStream(data);
    } catch (e) { console.error(e); }
  }, [streamId]);

  const fetchLogs = useCallback(async () => {
    try {
      const { data } = await api.get(`/api/streams/${streamId}/logs`);
      setLogs(data.logs || []);
    } catch (e) {}
  }, [streamId]);

  useEffect(() => {
    fetchStream();
    fetchLogs();
    const t = setInterval(() => { fetchStream(); fetchLogs(); }, 3000);
    return () => clearInterval(t);
  }, [fetchStream, fetchLogs]);

  const action = async (type) => {
    setLoading(true);
    try {
      if (type === 'stop') await api.post(`/api/streams/${streamId}/stop`);
      if (type === 'restart') await api.post(`/api/streams/${streamId}/restart`);
      if (type === 'delete') { await api.delete(`/api/streams/${streamId}`); onClose(); onRefresh(); return; }
      if (type === 'autostop') await api.patch(`/api/streams/${streamId}/schedule-stop`, { duration: Number(stopDuration) });
      await fetchStream(); onRefresh();
    } catch (e) { alert(e.response?.data?.error || e.message); }
    setLoading(false);
  };

  if (!stream) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal--wide" onClick={e => e.stopPropagation()}>
        <div className="modal__header">
          <div>
            <h2>{stream.title}</h2>
            <StatusBadge status={stream.status} />
          </div>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>
        <div className="modal__body">
          <div className="detail-grid">
            <div className="detail-card">
              <h4>📋 Metadata Stream</h4>
              <table className="detail-table">
                <tbody>
                  <tr><td>ID</td><td><code>{stream.id}</code></td></tr>
                  <tr><td>Platform</td><td>{stream.platform}</td></tr>
                  <tr><td>Bitrate</td><td>{stream.bitrate}k kbps</td></tr>
                  <tr><td>Video Aktif</td><td>{stream.currentVideo || '—'}</td></tr>
                  <tr><td>Loop Count</td><td>{stream.loopCount || 0}x</td></tr>
                  <tr><td>Mulai</td><td>{fmtDate(stream.startedAt)}</td></tr>
                  <tr><td>Durasi</td><td>{stream.startedAt ? fmtDuration(stream.startedAt) : '—'}</td></tr>
                  <tr><td>Playlist</td><td>{stream.playlist?.length || 0} video</td></tr>
                </tbody>
              </table>
            </div>

            <div className="detail-card">
              <h4>⏱ Auto-Stop</h4>
              <div className="autostop-form">
                <input className="input" type="number" placeholder="Menit" value={stopDuration} onChange={e => setStopDuration(e.target.value)} />
                <button className="btn btn--warning" onClick={() => action('autostop')} disabled={!stopDuration}>Atur Stop</button>
              </div>
              {stream.duration && <p className="hint">Terjadwal stop: {stream.duration} menit setelah mulai</p>}

              <h4 style={{ marginTop: '1rem' }}>🎬 Playlist</h4>
              <div className="playlist-view">
                {(stream.playlist || []).map((v, i) => (
                  <div key={i} className={`playlist-view__item ${stream.currentVideo === v.name ? 'playlist-view__item--active' : ''}`}>
                    <span>{i + 1}.</span>
                    <span>{v.name}</span>
                    {stream.currentVideo === v.name && <span className="playing-badge">▶ playing</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="logs-panel">
            <h4>📜 Log Stream (live)</h4>
            <div className="logs-output">
              {logs.length === 0 && <span className="log-line log-line--muted">Belum ada log...</span>}
              {logs.map((l, i) => (
                <div key={i} className={`log-line log-line--${l.level}`}>
                  <span className="log-ts">{l.ts?.slice(11, 19)}</span>
                  <span>{l.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="modal__footer">
          <button className="btn btn--danger" onClick={() => action('delete')} disabled={loading}>🗑 Hapus</button>
          <div style={{ flex: 1 }} />
          <button className="btn" onClick={() => action('restart')} disabled={loading}>🔄 Restart</button>
          {stream.status === 'active' || stream.status === 'reconnecting'
            ? <button className="btn btn--stop" onClick={() => action('stop')} disabled={loading}>⏹ Stop Stream</button>
            : null
          }
        </div>
      </div>
    </div>
  );
}

// ── Main App ───────────────────────────────────────────────────────────────────
export default function App() {
  const [streams, setStreams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  const fetchStreams = useCallback(async () => {
    try {
      const { data } = await api.get('/api/streams');
      setStreams(data);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchStreams();
    const t = setInterval(fetchStreams, 5000);
    return () => clearInterval(t);
  }, [fetchStreams]);

  const filtered = streams.filter(s => {
    if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus !== 'all' && s.status !== filterStatus) return false;
    return true;
  });

  const stats = {
    active: streams.filter(s => s.status === 'active').length,
    scheduled: streams.filter(s => s.status === 'scheduled').length,
    total: streams.length
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header__brand">
          <div className="header__logo">
            <span className="logo-icon">◉</span>
            <span className="logo-text">LoopStream</span>
          </div>
        </div>
        <nav className="header__nav">
          <span className="nav-item nav-item--active">Dashboard</span>
        </nav>
        <div className="header__actions">
          {stats.active > 0 && (
            <div className="live-indicator">
              <span className="live-dot" />
              {stats.active} LIVE
            </div>
          )}
          <button className="btn btn--primary" onClick={() => setShowCreate(true)}>
            + Buat Stream
          </button>
        </div>
      </header>

      {/* Main */}
      <main className="main">
        {/* Stats */}
        <div className="stats-row">
          <div className="stat-card">
            <span className="stat-card__value" style={{ color: '#22c55e' }}>{stats.active}</span>
            <span className="stat-card__label">Live Sekarang</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__value" style={{ color: '#f59e0b' }}>{stats.scheduled}</span>
            <span className="stat-card__label">Terjadwal</span>
          </div>
          <div className="stat-card">
            <span className="stat-card__value">{stats.total}</span>
            <span className="stat-card__label">Total Stream</span>
          </div>
        </div>

        {/* Filters */}
        <div className="filter-bar">
          <input className="input filter-bar__search" placeholder="🔍 Cari stream..." value={search} onChange={e => setSearch(e.target.value)} />
          <div className="filter-bar__tabs">
            {['all', 'active', 'scheduled', 'stopped'].map(s => (
              <button key={s} className={`tab ${filterStatus === s ? 'tab--active' : ''}`} onClick={() => setFilterStatus(s)}>
                {s === 'all' ? 'Semua' : s === 'active' ? '🟢 Aktif' : s === 'scheduled' ? '🟡 Terjadwal' : '⚫ Selesai'}
              </button>
            ))}
          </div>
        </div>

        {/* Stream Grid */}
        {loading ? (
          <div className="empty-state">⏳ Memuat...</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon">📡</div>
            <h3>{streams.length === 0 ? 'Belum ada stream' : 'Tidak ada hasil'}</h3>
            <p>{streams.length === 0 ? 'Klik "+ Buat Stream" untuk memulai live streaming.' : 'Coba ubah filter pencarian.'}</p>
            {streams.length === 0 && <button className="btn btn--primary" onClick={() => setShowCreate(true)}>+ Buat Stream Pertama</button>}
          </div>
        ) : (
          <div className="stream-grid">
            {filtered.map(s => <StreamCard key={s.id} stream={s} onClick={setSelectedId} />)}
          </div>
        )}
      </main>

      {/* Modals */}
      {showCreate && (
        <CreateStreamModal
          onClose={() => setShowCreate(false)}
          onCreated={() => fetchStreams()}
        />
      )}
      {selectedId && (
        <StreamDetail
          streamId={selectedId}
          onClose={() => setSelectedId(null)}
          onRefresh={fetchStreams}
        />
      )}
    </div>
  );
}
