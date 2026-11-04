/* ============================================================
   Los estilos de los diálogos de exportación (F1.17 · D-19)
   ------------------------------------------------------------
   Vivían dentro de `js/editor/export-project.js` y sólo los veía el
   Traductor. El diálogo único de los cuatro entornos necesita los mismos
   —si cada entorno se pintara el suyo, la función se reconocería por el
   dibujo y no por lo que hace—, así que se sacan aquí.

   Se inyectan una sola vez, con un id propio: dos exportaciones seguidas no
   pueden dejar dos hojas de estilo iguales en el `<head>`.
   ============================================================ */

const STYLE_ID = 'bw-export-styles';

export const EXPORT_CSS = `
.bwdlg-back{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;
  background:rgba(4,3,2,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  font-family:var(--sans);animation:bwFade .16s ease}
@keyframes bwFade{from{opacity:0}to{opacity:1}}
.bwdlg{width:min(430px,calc(100vw - 32px));background:var(--glass-1);border:1px solid var(--glass-border);
  border-radius:16px;box-shadow:var(--shadow);padding:20px;color:var(--text)}
.bwdlg h3{margin:0 0 5px;font-size:16px;font-weight:600;letter-spacing:0;text-transform:none;color:var(--text)}
.bwdlg p{margin:0 0 14px;font-size:13px;line-height:1.5;color:var(--text-dim)}
.bwdlg-opts{display:flex;flex-direction:column;gap:8px}
.bwdlg-opts button{display:flex;flex-direction:column;gap:2px;align-items:flex-start;text-align:left;
  padding:11px 13px;border-radius:11px;border:1px solid var(--glass-border);background:var(--glass-2);
  color:var(--text);cursor:pointer;font-family:inherit;transition:border-color .15s,background .15s,transform .1s}
.bwdlg-opts button:hover{border-color:var(--accent);background:var(--glass-3)}
.bwdlg-opts button:active{transform:scale(.995)}
.bwdlg-opts button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.bwdlg-opts b{font-size:13.5px;font-weight:600}
.bwdlg-opts span{font-size:12px;color:var(--text-dim)}
.bwdlg-opts button:disabled{opacity:.45;cursor:default;transform:none}
.bwdlg-opts button:disabled:hover{border-color:var(--glass-border);background:var(--glass-2)}
.bwdlg-files{display:flex;flex-direction:column;gap:4px;margin:0 0 13px;padding:10px 12px;
  border-radius:10px;border:1px solid var(--glass-border);background:var(--glass-2);
  font-family:var(--mono);font-size:11.5px;color:var(--text-dim)}
.bwdlg-files span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bwdlg-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}
.bwdlg-foot button[hidden]{display:none}
.bwdlg-foot button{padding:8px 14px;border-radius:9px;border:1px solid var(--glass-border);
  background:transparent;color:var(--text-dim);cursor:pointer;font-family:inherit;font-size:13px}
.bwdlg-foot button:hover{color:var(--text);border-color:var(--border-hi)}
.bwbusy{position:fixed;inset:0;z-index:81;display:flex;align-items:center;justify-content:center;
  background:rgba(4,3,2,.5);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);font-family:var(--sans)}
.bwbusy-card{display:flex;align-items:center;gap:14px;padding:16px 20px;border-radius:14px;
  background:var(--glass-solid);border:1px solid var(--glass-border);box-shadow:var(--shadow);color:var(--text)}
.bwbusy-card .spin{width:24px;height:24px;flex:none;border-radius:50%;
  border:3px solid rgba(var(--accent-rgb),.3);border-top-color:var(--accent);animation:bwSpin .8s linear infinite}
@keyframes bwSpin{to{transform:rotate(360deg)}}
.bwbusy-card .msg{font-size:13.5px;line-height:1.35}
.bwbusy-card .sub{font-size:11.5px;color:var(--text-mute);font-family:var(--mono);margin-top:2px}
/* Las tres casillas del diálogo único (D-19). */
.bwx-list{display:flex;flex-direction:column;gap:6px;margin:0 0 12px}
.bwx-row{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:11px;
  border:1px solid var(--glass-border);background:var(--glass-2);cursor:pointer}
.bwx-row:hover{border-color:var(--accent)}
.bwx-row[data-off="1"]{opacity:.5;cursor:default}
.bwx-row[data-off="1"]:hover{border-color:var(--glass-border)}
.bwx-row input{margin:2px 0 0;accent-color:var(--accent);flex:none}
.bwx-row .bwx-txt{display:flex;flex-direction:column;gap:2px;min-width:0}
.bwx-row b{font-size:13.5px;font-weight:600;color:var(--text)}
.bwx-row span{font-size:12px;line-height:1.4;color:var(--text-dim)}
.bwx-pdf{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-radius:11px;
  border:1px dashed var(--glass-border);background:transparent;cursor:pointer}
.bwx-pdf:hover{border-color:var(--accent)}
.bwx-pdf input{margin:2px 0 0;accent-color:var(--accent);flex:none}
.bwx-pdf .bwx-txt{display:flex;flex-direction:column;gap:2px;min-width:0}
.bwx-pdf b{font-size:13.5px;font-weight:600;color:var(--text)}
.bwx-pdf span{font-size:12px;line-height:1.4;color:var(--text-dim)}
.bwdlg-foot button[data-x="go"]{border-color:var(--accent);color:var(--text);background:var(--glass-3);font-weight:600}
.bwdlg-foot button[data-x="go"]:disabled{opacity:.45;cursor:default}
`;

export function asegurarEstilos() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = EXPORT_CSS;
  document.head.appendChild(s);
}
