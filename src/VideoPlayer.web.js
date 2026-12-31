import { createElement, useEffect } from 'react';
export default function VideoPlayer({ id, title, onEnd, onFail }) {
  useEffect(() => {
    const hear = (e) => { if (e.origin !== location.origin || e.data?.from !== 'satchel-watch') return; if (e.data.what === 'ended') onEnd(); if (e.data.what === 'failed') onFail(); };
    addEventListener('message', hear);
    return () => removeEventListener('message', hear);
  });
  return createElement('iframe', { key: id, src: `/watch.html?v=${encodeURIComponent(id)}`, title: `YouTube video: ${title}`, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullScreen: true, style: { width: '100%', height: '100%', border: 0, display: 'block', background: '#000' } });
}
