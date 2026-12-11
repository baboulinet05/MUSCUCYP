/* Envoi du .aab à Google Play depuis la CI.
 *
 * Écrit sans dépendance ni action tierce : la clé du compte de service ne passe
 * que par ce fichier. Node 22 suffit (fetch et crypto sont dans le standard).
 *
 *   node tools/play-upload.js <chemin du .aab>
 *
 * Variables attendues :
 *   PLAY_SERVICE_ACCOUNT_JSON  la clé JSON du compte de service, collée telle quelle
 *   PLAY_PACKAGE               identifiant du paquet (défaut : fr.carnetdefonte.app)
 *   PLAY_TRACK                 canal à alimenter, ou vide pour déposer le fichier
 *                              sans le distribuer (défaut : vide)
 *
 * Sans canal, le bundle apparaît simplement dans la bibliothèque de la Play Console :
 * on garde la main sur le moment où une version part réellement chez les gens.
 */
const fs = require('fs'), crypto = require('crypto');

const PKG = process.env.PLAY_PACKAGE || 'fr.carnetdefonte.app';
const TRACK = (process.env.PLAY_TRACK || '').trim();
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}`;
const sortie = (n, m) => { console.log(`::${n} title=Play Store::${m}`); if (n === 'error') process.exit(1) };

const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

/* Google veut un jeton OAuth : on signe une assertion avec la clé privée du compte de service. */
async function jeton(sa) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'RS256', typ: 'JWT' });
  const corps = b64({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
  });
  const sig = crypto.createSign('RSA-SHA256').update(`${head}.${corps}`).end()
    .sign(sa.private_key).toString('base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${corps}.${sig}` })
  });
  const j = await r.json();
  if (!r.ok) throw new Error('authentification refusée : ' + (j.error_description || j.error || r.status));
  return j.access_token;
}

async function appel(tok, url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { authorization: 'Bearer ' + tok, ...(opt.headers || {}) } });
  const txt = await r.text();
  let j = {}; try { j = JSON.parse(txt) } catch (e) { }
  if (!r.ok) throw new Error(`${opt.method || 'GET'} ${url.split('/v3/')[1] || url} → ${r.status} ${(j.error && j.error.message) || txt.slice(0, 200)}`);
  return j;
}

(async () => {
  const aab = process.argv[2];
  if (!aab || !fs.existsSync(aab)) sortie('error', 'fichier .aab introuvable : ' + aab);
  const brut = process.env.PLAY_SERVICE_ACCOUNT_JSON;
  if (!brut) return sortie('warning', 'secret PLAY_SERVICE_ACCOUNT_JSON absent : envoi ignoré, le .aab reste téléchargeable dans les artefacts.');

  let sa; try { sa = JSON.parse(brut) } catch (e) { return sortie('error', 'le secret n\'est pas un JSON valide : recopie le fichier de clé en entier.') }
  if (!sa.client_email || !sa.private_key) return sortie('error', 'le JSON ne ressemble pas à une clé de compte de service (client_email ou private_key manquant).');

  const tok = await jeton(sa);
  const { id } = await appel(tok, `${API}/edits`, { method: 'POST' });

  const octets = fs.readFileSync(aab);
  const up = await appel(tok, `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}/edits/${id}/bundles?uploadType=media`,
    { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: octets });
  const code = up.versionCode;

  if (TRACK) {
    await appel(tok, `${API}/edits/${id}/tracks/${TRACK}`, {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ track: TRACK, releases: [{ versionCodes: [String(code)], status: 'draft' }] })
    });
  }
  await appel(tok, `${API}/edits/${id}:commit`, { method: 'POST' });

  sortie('notice', TRACK
    ? `version ${code} déposée sur le canal ${TRACK}, en brouillon : à promouvoir depuis la Play Console.`
    : `version ${code} déposée dans la bibliothèque : elle apparaît maintenant dans « Ajouter depuis la bibliothèque ».`);
})().catch(e => sortie('error', e.message));
