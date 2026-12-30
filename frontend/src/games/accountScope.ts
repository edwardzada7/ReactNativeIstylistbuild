/**
 * Games keep their progress (levels, stars, best score) in the page's localStorage. That storage belongs to the device, so
 * without this the next person to sign in on the same phone saw the previous player's progress.
 * This prefixes every "istylist_*" storage key with the signed-in user's id, so each account has its own progress.
 */
import { GAME_MASCOT } from './mascotData';

export function scopeGameToUser(html: string, uid: string | null | undefined, dark = false, gender: 'male' | 'female' = 'female'): string {
  const clean = String(uid || 'guest').replace(/[^A-Za-z0-9_-]/g, '');
  const prefix = JSON.stringify(`u${clean}:`);
  const shim =
    `(function(){try{var P=Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem,p=${prefix};` +
    `function m(k){k=String(k);return k.indexOf('istylist_')===0?p+k:k;}` +
    `P.getItem=function(k){return g.call(this,m(k));};P.setItem=function(k,v){return s.call(this,m(k),v);};P.removeItem=function(k){return r.call(this,m(k));};}catch(e){}})();` +
    (dark ? 'window.__DARK=true;' : '') +
    // mascot peeking over the start / result cards: window.__mascot(ctx, 'wave' | 'celebrate' | 'sad', x, y, size)
    `(function(){var M=${JSON.stringify(GAME_MASCOT[gender])},I={};Object.keys(M).forEach(function(k){var i=new Image();i.src=M[k];I[k]=i;});` +
    `window.__mascot=function(c,k,x,y,s){var i=I[k];if(i&&i.complete&&i.naturalWidth)c.drawImage(i,x,y,s,s);};})();`;
  return html.replace('<script>', () => '<script>' + shim);
}
