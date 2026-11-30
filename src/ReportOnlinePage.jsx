import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Clock3, Timer, Link2, Copy, Eraser, Pencil, Eye, Plus, Trash2 } from 'lucide-react';
import './report-online.css';

// Report online: preenchimento manual por IE (dados da Twilio) e consolidado na hora.
// Os dados ficam salvos no navegador e podem ser compartilhados por link (o report vai dentro do próprio link).
const STORAGE = 'rel360-report-online-v1';
const IES = ['PUCRS', 'FAAP', 'PUC-SP', 'FSL', 'FIA', 'UNESC', 'IMPACTA'];
const CATS = ['ACESSOS', 'ATENDIMENTO', 'CURSO/CRONOGRAMA', 'DOCUMENTOS', 'FINANCEIRO', 'PLATAFORMA', 'MATRÍCULA', 'AVALIAÇÕES/NOTAS', 'OUTROS'];
const today = () => new Date().toISOString().slice(0, 10);
const blank = () => ({ title: 'Report de atendimento', date: today(), period: '', rows: IES.map(ie => ({ ie, volume: '', tpr: '', tmc: '', cat: '', motivo: '' })) });

// "2:58", "02:58", "1:02:58" ou só segundos -> segundos
const toSec = v => { const s = String(v || '').trim(); if (!s) return null; if (/^\d+$/.test(s)) return Number(s); const p = s.split(':').map(Number); if (p.some(n => !Number.isFinite(n))) return null; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : null; };
const T = n => { if (n == null) return '—'; n = Math.floor(n + 1e-9); /* trunca os segundos, como o Data Studio */ return `${String(Math.floor(n / 3600)).padStart(2, '0')}:${String(Math.floor(n % 3600 / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`; };
const F = n => Number(n || 0).toLocaleString('pt-BR');
const fmtTime = v => { const s = toSec(v); return s == null ? v : T(s); };
const brDate = d => d ? d.split('-').reverse().join('/') : '';

const encode = obj => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

export default function ReportOnlinePage() {
  const shared = useMemo(() => { try { const h = window.location.hash.match(/^#r=(.+)$/); return h ? decode(h[1]) : null; } catch { return null; } }, []);
  const [data, setData] = useState(() => { if (shared) return shared; try { const s = localStorage.getItem(STORAGE); return s ? JSON.parse(s) : blank(); } catch { return blank(); } });
  const [edit, setEdit] = useState(!shared);
  const [readOnly, setReadOnly] = useState(!!shared);
  const [sort, setSort] = useState('volume');
  const [msg, setMsg] = useState('');

  useEffect(() => { if (!readOnly) { try { localStorage.setItem(STORAGE, JSON.stringify(data)); } catch { /* sem armazenamento */ } } }, [data, readOnly]);
  const flash = t => { setMsg(t); setTimeout(() => setMsg(''), 2600); };

  const set = (i, k, v) => setData(d => ({ ...d, rows: d.rows.map((r, j) => j === i ? { ...r, [k]: v } : r) }));
  const filled = data.rows.filter(r => Number(r.volume) > 0);
  const volume = filled.reduce((s, r) => s + Number(r.volume), 0);
  const avg = k => { const v = filled.map(r => toSec(r[k])).filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  const wavg = k => { const q = filled.filter(r => toSec(r[k]) != null); const w = q.reduce((s, r) => s + Number(r.volume), 0); return w ? q.reduce((s, r) => s + toSec(r[k]) * Number(r.volume), 0) / w : null; };
  const tpr = avg('tpr'), tmc = avg('tmc');
  const sorted = [...filled].sort((a, b) => sort === 'volume' ? b.volume - a.volume : (toSec(a[sort]) ?? 1e9) - (toSec(b[sort]) ?? 1e9));
  const invalid = r => (r.tpr && toSec(r.tpr) == null) || (r.tmc && toSec(r.tmc) == null);

  const shareLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#r=${encode(data)}`;
    try { await navigator.clipboard.writeText(url); flash('Link copiado! Quem abrir verá este report exatamente como está agora.'); } catch { window.prompt('Copie o link do report:', url); }
  };
  const copyText = async () => {
    const lines = [`*${data.title}* — ${brDate(data.date)}${data.period ? ` (${data.period})` : ''}`, '', `Volume total: ${F(volume)}`, `TPR médio: ${T(tpr)}`, `TMC médio: ${T(tmc)}`, '', '*Indicadores por IE*',
      ...sorted.map(r => `• ${r.ie}: ${F(r.volume)} atend. | TPR ${fmtTime(r.tpr) || '—'} | TMC ${fmtTime(r.tmc) || '—'}`), '', '*Motivo principal*',
      ...sorted.filter(r => r.cat || r.motivo).map(r => `• ${r.ie}: ${[r.cat, r.motivo].filter(Boolean).join(' - ')}`)];
    try { await navigator.clipboard.writeText(lines.join('\n')); flash('Resumo copiado. Pode colar no WhatsApp, Teams ou e-mail.'); } catch { window.prompt('Copie o resumo:', lines.join('\n')); }
  };
  const clear = () => { if (window.confirm('Limpar todos os campos do report?')) { setData(blank()); setEdit(true); } };
  const editCopy = () => { window.history.replaceState(null, '', window.location.pathname); setReadOnly(false); setEdit(true); flash('Agora você está editando uma cópia deste report.'); };

  return <div className="roPage">
    {readOnly && <div className="roShared">🔗 Você está vendo um report compartilhado (somente leitura). <button onClick={editCopy}>Editar uma cópia</button></div>}

    <div className="roHead">
      {edit ? <div className="roMeta">
        <label>Título<input value={data.title} onChange={e => setData({ ...data, title: e.target.value })} /></label>
        <label>Data<input type="date" value={data.date} onChange={e => setData({ ...data, date: e.target.value })} /></label>
        <label>Período / turno<input placeholder="ex.: 08h às 12h" value={data.period} onChange={e => setData({ ...data, period: e.target.value })} /></label>
      </div> : <div className="roTitle"><h2>{data.title}</h2><span>{brDate(data.date)}{data.period ? ` · ${data.period}` : ''}</span></div>}
      <div className="roActions" data-html2canvas-ignore="true">
        {!readOnly && <button className={edit ? 'primary' : ''} onClick={() => setEdit(!edit)}>{edit ? <><Eye size={15} /> Ver report</> : <><Pencil size={15} /> Editar dados</>}</button>}
        <button onClick={copyText}><Copy size={15} /> Copiar resumo</button>
        <button onClick={shareLink}><Link2 size={15} /> Copiar link</button>
        {!readOnly && <button className="ghost" onClick={clear}><Eraser size={15} /> Limpar</button>}
      </div>
    </div>
    {msg && <div className="roMsg">{msg}</div>}

    <div className="roCards">
      <div><span className="ic"><BarChart3 /></span><div><small>Volume total</small><b>{F(volume)}</b></div></div>
      <div><span className="ic"><Clock3 /></span><div><small>TPR médio</small><b>{T(tpr)}</b>{wavg('tpr') != null && <em>ponderado pelo volume: {T(wavg('tpr'))}</em>}</div></div>
      <div><span className="ic"><Timer /></span><div><small>TMC médio</small><b>{T(tmc)}</b>{wavg('tmc') != null && <em>ponderado pelo volume: {T(wavg('tmc'))}</em>}</div></div>
    </div>

    {edit ? <section className="roPanel">
      <h3>Preenchimento por IE</h3>
      <p>Digite os dados da Twilio. TPR e TMC podem ser digitados como <b>2:58</b>, <b>00:02:58</b> ou em segundos. O consolidado acima atualiza na hora e tudo fica salvo neste navegador.</p>
      <div className="roScroll"><table className="roForm">
        <thead><tr><th>IE</th><th>Volume</th><th>TPR</th><th>TMC</th><th>Categoria do motivo</th><th>Motivo principal</th><th /></tr></thead>
        <tbody>{data.rows.map((r, i) => <tr key={i} className={invalid(r) ? 'err' : ''}>
          <td><input className="ie" value={r.ie} onChange={e => set(i, 'ie', e.target.value.toUpperCase())} /></td>
          <td><input className="num" inputMode="numeric" placeholder="0" value={r.volume} onChange={e => set(i, 'volume', e.target.value.replace(/\D/g, ''))} /></td>
          <td><input className="time" placeholder="00:00:00" value={r.tpr} onChange={e => set(i, 'tpr', e.target.value)} onBlur={e => toSec(e.target.value) != null && set(i, 'tpr', T(toSec(e.target.value)))} /></td>
          <td><input className="time" placeholder="00:00:00" value={r.tmc} onChange={e => set(i, 'tmc', e.target.value)} onBlur={e => toSec(e.target.value) != null && set(i, 'tmc', T(toSec(e.target.value)))} /></td>
          <td><select value={r.cat} onChange={e => set(i, 'cat', e.target.value)}><option value="">—</option>{CATS.map(c => <option key={c}>{c}</option>)}</select></td>
          <td><input className="mot" list="roMotivos" placeholder="ex.: Dúvidas de primeiro acesso" value={r.motivo} onChange={e => set(i, 'motivo', e.target.value)} /></td>
          <td><button className="del" title="Remover IE" onClick={() => setData(d => ({ ...d, rows: d.rows.filter((_, j) => j !== i) }))}><Trash2 size={14} /></button></td>
        </tr>)}</tbody>
      </table></div>
      <datalist id="roMotivos">{[...new Set(data.rows.map(r => r.motivo).filter(Boolean).concat(['Dúvidas de primeiro acesso', 'Declaração de conclusão', 'Dúvidas sobre certificação', 'Orientação sobre prazos do curso', 'Falta de interação do aluno', 'Segunda via de boleto', 'Acesso à plataforma']))].map(m => <option key={m} value={m} />)}</datalist>
      <button className="roAdd" onClick={() => setData(d => ({ ...d, rows: [...d.rows, { ie: '', volume: '', tpr: '', tmc: '', cat: '', motivo: '' }] }))}><Plus size={15} /> Adicionar IE</button>
      {data.rows.some(invalid) && <div className="roWarn">Há tempos em formato inválido (linhas em vermelho). Use 00:02:58, 2:58 ou segundos.</div>}
    </section> : null}

    <div className="roGrid">
      <section className="roPanel">
        <h3 className="center">Indicadores por IE</h3>
        <table className="roTable">
          <thead><tr>
            <th>IE</th>
            {[['volume', 'Volume'], ['tpr', 'TPR'], ['tmc', 'TMC']].map(([k, l]) => <th key={k} className={sort === k ? 'on' : ''} onClick={() => setSort(k)}>{l}{sort === k ? (k === 'volume' ? ' ▾' : ' ▴') : ''}</th>)}
          </tr></thead>
          <tbody>{sorted.map(r => <tr key={r.ie}><td>{r.ie}</td><td>{F(r.volume)}</td><td>{fmtTime(r.tpr) || '—'}</td><td>{fmtTime(r.tmc) || '—'}</td></tr>)}
            {!sorted.length && <tr><td colSpan={4} className="empty">Preencha o volume de pelo menos uma IE.</td></tr>}</tbody>
        </table>
      </section>
      <section className="roPanel">
        <h3 className="center">Motivos de contato</h3>
        <table className="roTable">
          <thead><tr><th>IE</th><th>Motivo principal</th></tr></thead>
          <tbody>{sorted.filter(r => r.cat || r.motivo).map(r => <tr key={r.ie}><td>{r.ie}</td><td>{r.cat && <b>{r.cat}</b>}{r.cat && r.motivo ? ' - ' : ''}{r.motivo}</td></tr>)}
            {!sorted.some(r => r.cat || r.motivo) && <tr><td colSpan={2} className="empty">Nenhum motivo preenchido.</td></tr>}</tbody>
        </table>
      </section>
    </div>
  </div>;
}
