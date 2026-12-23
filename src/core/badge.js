// The same stamp as an Open Badges 3.0 / W3C Verifiable Credential.
//
// The signature on a stamp IS the signature on this document (cryptosuite
// eddsa-jcs-2022). The small QR form and the long JSON form are one signed object,
// so either can be rebuilt from the other.

import { hash, concat, utf8, u32 } from './rng.js';
import { sha256 } from '../vendor/noble.js';
import { toBase58, toBase64 } from './text.js';
import { TRACKS } from '../tracks/index.js';

export const didOf = (key) => 'did:key:z' + toBase58(concat(new Uint8Array([0xED, 0x01]), key));
const methodOf = (key) => didOf(key) + '#' + didOf(key).slice(8);
const timeOf = (minute) => new Date(minute * 60000).toISOString().replace('.000Z', 'Z');

// JSON Canonicalization Scheme, RFC 8785, for the strings, whole numbers and lists used here.
export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}

const CONTEXT = ['https://www.w3.org/ns/credentials/v2', 'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'];

export function badgeOf(s, { race }) {
  const track = TRACKS.find((t) => t.id === s.track), done = race.done || { level: 0, lead: 0, result: 'unfinished' };
  const title = `${track.name}, level ${done.level}`, issuer = s.witness || { key: s.holder, name: s.name };
  const seed = toBase64(concat(new Uint8Array([s.track, s.recipe, s.start]), s.nonce, u32(s.minute), u32(s.tries)));
  const id = toBase64(hash(s.holder, s.nonce, u32(s.minute), new Uint8Array([s.track])).slice(0, 12));
  return {
    '@context': CONTEXT,
    id: 'urn:learning-passport:stamp:' + id,
    type: ['VerifiableCredential', 'OpenBadgeCredential'],
    name: title,
    issuer: { id: didOf(issuer.key), type: ['Profile'], name: issuer.name || 'No name given' },
    validFrom: timeOf(s.minute),
    credentialSubject: {
      id: didOf(s.holder),
      type: ['AchievementSubject'],
      achievement: {
        id: `urn:learning-passport:level:${track.key}:${done.level}:${s.recipe}`,
        type: ['Achievement'],
        name: title,
        description: track.can[done.level - 1] || 'No level reached.',
        criteria: { narrative: 'Got three ahead on fresh challenges made by this level\'s recipe, where a right answer counts one up and a wrong one counts one down. Someone who solves 1 in 4 gets there about 1 time in 28.' },
      },
    },
    evidence: [{
      type: ['Evidence'],
      name: 'The whole test',
      description: s.witness ? 'Done in front of the issuer, with challenges the issuer\'s device picked on the spot.' : 'Done alone. Nobody watched.',
      narrative: canonical({ holder: s.name || '', seed, mode: s.mode, answers: s.answers.map((a) => [a.text, a.tenths]), result: done.result, lead: done.lead }),
    }],
  };
}

function proofOf(s) {
  const key = s.witness ? s.witness.key : s.holder;
  return { '@context': CONTEXT, type: 'DataIntegrityProof', cryptosuite: 'eddsa-jcs-2022', created: timeOf(s.minute), verificationMethod: methodOf(key), proofPurpose: 'assertionMethod' };
}

export function hashToSign(s, played) {
  return concat(sha256(utf8(canonical(proofOf(s)))), sha256(utf8(canonical(badgeOf(s, played)))));
}

export function signedBadge(s, played) {
  return { ...badgeOf(s, played), proof: { ...proofOf(s), proofValue: 'z' + toBase58(s.signature) } };
}
