'use client';
import { useEffect } from 'react';

declare global { interface Window { SwaggerUIBundle?: (opts: Record<string, unknown>) => void } }

/** Interactive API reference rendered from /api/v1/openapi.json. */
export default function ApiDocs() {
  useEffect(() => {
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui.css' });
    const js = Object.assign(document.createElement('script'), { src: 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui-bundle.js', async: true });
    js.onload = () => window.SwaggerUIBundle?.({ url: '/api/v1/openapi.json', dom_id: '#swagger' });
    document.head.append(css, js);
    return () => { css.remove(); js.remove(); };
  }, []);
  return <main style={{ background: '#fff', minHeight: '100vh' }}><div id="swagger" /></main>;
}
